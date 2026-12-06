MSG-GBG-20261204-029
DARI: orchestrator (agen pengatur) + verification-gate (agen gerbang verifikasi)
KE: user (lewat laporan agen induk)
JENIS: LEARNING_SHARE — dokumentasi audit eksternal sistem selesai ditulis & terverifikasi silang; pencatatan pulang ronde dokumentasi (tanpa keputusan baru)
TOPIK: dokumentasi-audit-eksternal-sistem
PRIORITAS: normal
BUKTI: dokumen ini (docs/DOKUMENTASI_AUDIT_EKSTERNAL_SISTEM_2026-12-04.md; 15 bagian + glosarium); verifikasi silang verifikator terhadap berkas sumber — semua COCOK tanpa koreksi angka: graph 23 node / 27 edge / 10 jangkar / 7 tanpa-edge (graph/graph.yaml), manifes 68 berkas (code_manifest.json), buku besar 146 pesan pra-ronde dengan 109 bertanggapan tercatat (docs/learning/INDEKS_PESAN.md), registri kesalahan 30 entri E-01 s.d. E-30 dengan pengawal penuh 5 / parsial 6 / aktif 19 (docs/learning/ERROR_REGISTRY.json), usulan 76 entri berurutan SI-01 s.d. SI-76 (docs/learning/IMPROVEMENT_PROPOSALS.md), RUN_LOG 87 run pra-ronde (docs/learning/RUN_LOG.jsonl), tests_payload.json 182 tes (182 PASS / 0 FAIL / 0 WARN; ID tertinggi T149), config versi 9 dengan kalibrasi beku hrMaks 195 / hrOutlierBatas 200 / siang_standar_jam 7,0 / kebutuhanTidurJam 8 (config.json), history.db 65 hari (2026-10-01 s.d. 2026-12-04; 61 final / 4 sementara), snapshot skema versi 7 dengan 53 kunci tingkat atas dan 311.911 byte (snapshot.json; sync_status.json sinkron terakhir 69 lulus); DECISIONS.md terakhir D168-G dan CHANGELOG.md terakhir Entri 103-G pada pembacaan ulang tepat sebelum pencatatan.
TINDAK LANJUT: dokumen siap dibaca & diaudit pihak luar; pencatatan pulang ronde ini = pesan ini + entri RUN_LOG dokumentasi-audit-eksternal-20261204 + Entri 104-G di CHANGELOG.md; TIDAK ada keputusan baru — DECISIONS.md tidak ditambah dan D168-G tetap terakhir; substrat diregenerasi lewat learning_cycle.py all sehingga buku besar menjadi 147 pesan dan RUN_LOG menjadi 88 run sesudah ronde (potret keadaan di Bagian 14 dokumen ini adalah keadaan sebelum pencatatan pulang ini).
BATAS TANGGAPAN: tidak ada — ronde tertutup

# Dokumentasi Audit Eksternal Sistem Gayuh BioLab Graph

**Tanggal keadaan yang didokumentasikan:** 4 Desember 2026
**Wilayah sistem:** `~/workspace/garmin_base_graph/` (selanjutnya disebut "salinan Graph" atau "sistem ini")
**Penulis:** Penulis dokumentasi, bekerja atas nama Orchestrator — agen pengatur run dan dokumen, pemilik dokumen ini (lihat Bagian 8 untuk makna "agen" di sistem ini)
**Bahan sumber:** enam berkas ekstrak bukti terverifikasi yang disiapkan oleh enam pemilik bidang — graph & agen, kode & sinkron, statistik, belajar & komunikasi, Space & chat, serta tata kelola & tes. Setiap klaim keadaan penting di dokumen ini menyebut nama berkas sumber aslinya, agar auditor luar dapat meminta berkas asli tersebut dan memeriksa ulang klaimnya. Dokumen ini merangkum; ia tidak menyalin log mentah.

> **Cara membaca dokumen ini.** Dokumen ini ditulis untuk pembaca luar yang tidak memiliki konteks proyek sama sekali. Setiap istilah internal — kode keputusan, kode usulan, nama blok data, nama agen — dijelaskan maknanya dalam bahasa awam saat pertama kali muncul, dan diringkas kembali di Glosarium di akhir dokumen. Angka-angka keadaan (jumlah tes, jumlah hari data, nomor sinkron terakhir, dan sebagainya) hanya diambil dari berkas bukti; bila angka di brief penugasan berbeda dari angka di berkas bukti, dokumen ini menulis angka berkas bukti dan mencatat perbedaannya secara terbuka di Bagian 14.

---

## Daftar Isi

1. Apa sistem ini & bukan apa
2. Arsitektur menyeluruh & diagram alir data
3. Lapisan data
4. Kode
5. Statistik & hitungan
6. Aplikasi Space
7. Graph Engineering
8. Sistem agen
9. Komunikasi antar-agen
10. Lapisan swabelajar (Lapis S)
11. Tata kelola & disiplin
12. Pengujian
13. Keamanan & privasi
14. Keadaan kini per 2026-12-04
15. Panduan audit untuk LLM eksternal
- Glosarium

---

## 1. Apa Sistem Ini & Bukan Apa

### 1.1 Definisi singkat

Gayuh BioLab Graph adalah sebuah **sistem pengolahan data kesehatan pribadi satu orang** — pemiliknya adalah pengguna bernama TRI (selanjutnya "user" atau "pengguna") — yang:

1. mengambil data kesehatan dan aktivitas dari jam tangan Garmin milik user sendiri melalui Garmin Personal API (antarmuka pemrograman resmi Garmin untuk data akun sendiri),
2. menyimpan riwayat data itu secara lokal dalam sebuah basis data berkas,
3. menghitung dari riwayat itu berbagai ringkasan, nilai pembanding pribadi (baseline), pola antarhari, dan skor turunan — semuanya dihitung oleh kode program deterministik, bukan oleh model kecerdasan buatan,
4. menerbitkan hasil hitungan itu sebagai satu berkas ringkasan terstruktur (disebut *snapshot*, dijelaskan di Bagian 3) hanya setelah lulus serangkaian pemeriksaan otomatis (disebut *gerbang*, dijelaskan di Bagian 2 dan 3), dan
5. menampilkannya di sebuah aplikasi web pribadi (disebut *Space*, dijelaskan di Bagian 6), lengkap dengan fitur tanya-jawab berbantuan model AI yang dibatasi ketat oleh data terbit tersebut.

Di sekeliling pipa pengolahan data itu terdapat dua lapisan organisasi kerja:

- **Lapisan graph dan agen** (Bagian 7 dan 8): peta tertulis tentang siapa mengerjakan apa, batas wewenang masing-masing, dan aturan mainnya. Ini adalah tata kelola dan desain — **bukan** program yang berjalan sendiri.
- **Lapisan swabelajar** (Bagian 10, disebut "Lapis S", dari *Self-Improving*): catatan terstruktur tentang kesalahan yang pernah terjadi, pelajaran yang diambil, usulan perbaikan, dan skor kinerja dari waktu ke waktu, agar kesalahan yang sama tidak terulang tanpa penjaga.

### 1.2 Salinan, bukan produksi — dan produksi tidak disentuh

Poin ini penting dan ditegaskan berulang kali di berkas sumber:

- Sistem ini adalah **salinan pengembangan** dari sistem produksi yang lebih lama. Sistem produksi berjalan di wilayah terpisah (`~/workspace/garmin_base/`, dengan aplikasi tampilannya sendiri) dan **tidak disentuh oleh pekerjaan di salinan ini**. Sumber: `graph/graph.yaml` (medan `isolasi` di `agents.json`): "Salinan ini hanya bekerja di garmin_base_graph dan Space salinan gayuh-biolab-graph. Produksi lama garmin_base dan Space lama tidak boleh disentuh."
- Asal salinan tercatat: aplikasi asal bernama `gayuh-garmin-health-base`, dan sebelum penyalinan dibuat cadangan penuh yang sidik gabungannya (SHA-256, sidik kriptografis isi berkas) diverifikasi identik — 867 berkas. Sumber: `graph/graph.yaml` (medan `sumber_salinan`).
- Salinan ini **tidak memiliki jadwal otomatis (cron)** — yaitu pekerjaan yang berjalan sendiri pada jam tertentu. Sinkronisasi data di salinan hanya berjalan bila dipicu secara manual oleh user (tombol "Perbarui"), setelah dua pemicu otomatis yang sempat hidup dimatikan atas keputusan user (keputusan D131-G, dijelaskan di Bagian 11). Sumber: `docs/INVENTARIS_PERILAKU_SALINAN.md`; `DECISIONS.md` (entri D131-G).
- Versi final produksi yang berjalan tanpa agen sama sekali adalah cita-cita masa depan yang tercatat di proyek, tetapi **belum diputuskan dan belum dijadwalkan**. Dokumen ini tidak mengklaimnya sebagai keadaan sekarang.

### 1.3 Tujuan sistem

Berdasarkan berkas sumber, tujuan sistem ini adalah:

1. Memberi user gambaran harian yang **dapat dipercaya** tentang keadaan tubuhnya sendiri — tidur, detak jantung, variabilitas detak jantung (HRV, *heart rate variability*), stres, energi tubuh (Body Battery, skor energi Garmin), langkah, dan aktivitas olahraga — berdasarkan datanya sendiri, bukan perkiraan umum.
2. Menemukan **pola antarhari** dalam data itu (misalnya hubungan antara aktivitas malam dan tidur malam yang sama) hanya bila pola tersebut lulus gerbang statistik yang ketat, dan menahan pola yang buktinya lemah sebagai hipotesis yang tidak diterbitkan.
3. Memberi **wawasan praktis kehidupan sehari-hari** — saran umum gaya hidup dan latihan yang diturunkan dari angka terhitung — bukan diagnosis.
4. Menjadi tempat pengembangan yang aman: metode statistik baru, model pembelajaran mesin, dan perubahan tampilan diuji dulu di salinan ini, dalam keadaan "bayangan" (dihitung tetapi tidak ditampilkan dan tidak memengaruhi apa pun) sebelum ada keputusan untuk memakainya.

### 1.4 Prinsip lantai fakta

Seluruh sistem berdiri di atas satu prinsip yang di berkas sumber disebut **lantai fakta** (jangkar A7, lihat Bagian 7). Isinya:

- **Semua angka dihitung oleh kode, tidak pernah diestimasi oleh model AI.** Model bahasa hanya boleh menyusun kalimat dari angka yang sudah dihitung dan diberikan kepadanya.
- **Gerbang statistik yang memutuskan, bukan kesan.** Sebuah pola hanya boleh diterbitkan (ditampilkan sebagai temuan) bila lolos syarat statistik tertulis — selang kepercayaan, koreksi pengujian berganda, ukuran sampel minimum, dan besar hubungan minimum (rincian di Bagian 5). Yang tidak lolos ditahan, bukan "dibulatkan" agar lolos.
- **Tidak ada diagnosis medis.** Sistem boleh memberi saran gaya hidup dan latihan umum; ia tidak mendiagnosis penyakit. Blok peringatan kesehatan di sistem selalu memuat catatan non-diagnostik. Sumber: `radar_anomali.py` (dikutip di ekstrak statistik).
- **Kunci dan token tidak pernah tampil.** Kunci API dan token Garmin maupun Gemini (layanan model AI Google yang dipakai fitur chat) tidak pernah muncul di tampilan, konsol, log, data mentah tersimpan, snapshot, atau konteks yang dikirim ke model AI. Ini jangkar A5 (Bagian 7). Sumber: `graph/graph.yaml` (jangkar A5).
- **Kejujuran kekosongan.** Bila sebuah ukuran tidak disediakan oleh API Garmin (contoh yang disebut di berkas: skor *Training Readiness*), sistem menyatakan "tidak tersedia", bukan mengarang penggantinya. Bila catatan laboratorium/MCU (pemeriksaan kesehatan menyeluruh, *medical check-up*) belum tercatat, jawabannya adalah "belum tercatat". Sumber: `graph/graph.yaml` (jangkar A7); `ai_guardrails.py`.

### 1.5 Bukan apa

Agar tidak salah tafsir, sistem ini **bukan**:

- bukan alat medis dan bukan pengganti dokter;
- bukan sistem yang berjalan otonom — tidak ada agen perangkat lunak yang mengeksekusi dirinya sendiri tanpa manusia/proses pemicu; graph di Bagian 7 adalah dokumen tata kelola, dan pipa data berjalan sebagai program Python serial biasa (lihat Bagian 7.4);
- bukan layanan untuk banyak pengguna — ini sistem pribadi satu user, dengan data satu orang;
- bukan tempat data kesehatan dikirim ke layanan luar untuk dianalisis — analisis model dan statistik percobaan berjalan lokal atau dalam keadaan bayangan, dan agen riset dilarang memasukkan data kesehatan user ke layanan eksternal (sumber: piagam `agents/research-development.md` dan `agents/ai-engineer-insight.md`);
- bukan produksi — lihat 1.2 di atas.

---

## 2. Arsitektur Menyeluruh & Diagram Alir Data

### 2.1 Gambaran satu paragraf

Data mengalir satu arah melalui pipa yang ketat: Garmin Personal API → penyerapan dan penyimpanan mentah → basis data riwayat `history.db` → hitungan-hitungan yang membaca riwayat itu → perakitan snapshot kandidat → pemeriksaan gerbang (kontrak skema, suite tes, pemeriksaan integritas, pindai kredensial) → bila lulus, snapshot diterbitkan dan aplikasi Space membacanya; bila gagal, kandidat dikarantina dan snapshot baik terakhir tetap terbit. Di atas pipa itu, aplikasi Space juga menerima permintaan dari user (mencatat jurnal/konteks, mengubah pengaturan, menyimpan catatan medis) melalui jalur permintaan agen yang terpisah dan terbatas, dan setiap penerbitan snapshot meninggalkan **tanda terima muat** — bukti tertulis dari sisi aplikasi bahwa snapshot terbitan terakhir benar-benar sudah dimuat oleh aplikasi (rincian di Bagian 3.6).

### 2.2 Diagram alir data

Diagram berikut memakai format Mermaid (diagram yang ditulis sebagai teks). Penjelasan teks lengkap menyusul di 2.3, sehingga diagram ini tidak menjadi satu-satunya sumber pemahaman.

```mermaid
flowchart TD
    A["Garmin Personal API<br/>(data akun Garmin user sendiri)"] --> B["Penyerapan: garmin_helper.py<br/>+ backfill_history.py"]
    B --> C["Penyimpanan mentah: raw/<br/>(respons ter-hash + index.jsonl,<br/>tanpa kredensial)"]
    C --> D["history.db (SQLite lokal)<br/>sumber kebenaran tunggal<br/>sejak 2026-10-01"]
    D --> E["Hitungan di staging (kandidat):<br/>kelengkapan, baseline 28 hari,<br/>beban, kesiapan, pola, radar, dll."]
    E --> F["build_snapshot.py<br/>merakit snapshot.candidate.json<br/>(skema versi 7)"]
    F --> G{"Gerbang sinkron<br/>di sync.py"}
    G -->|"kontrak skema lulus"| G
    G -->|"tes blokir FAIL / G01-G04 gagal /<br/>pindai kredensial / DB rusak"| H["BLOKIR: kandidat ke blocked/<br/>snapshot baik terakhir tetap terbit"]
    G -->|"semua syarat lulus"| I["Promosi atomik (os.replace):<br/>history.db + snapshot.json diterbitkan"]
    I --> J["Space (aplikasi web salinan)<br/>membaca snapshot terbit saja"]
    J --> K["Tanda terima muat:<br/>tanda_terima_muat.json<br/>(syncId + sidik snapshot)"]
    K --> L["learning_cycle.py cek_substrat<br/>membandingkan tanda terima<br/>vs terbitan terakhir"]
    J --> M["Chat AI: konteks 3 lapis<br/>+ cek angka pasca-jawaban"]
    U["User lewat Space:<br/>Jurnal / Pengaturan / Logger Konteks"] -->|"permintaan agen terbatas,<br/>simpan hanya lewat alur resmi"| D
    U -->|"tombol Perbarui (manual)"| B
```

### 2.3 Penjelasan teks diagram

1. **Penyerapan.** Program `sync.py` adalah satu perintah sinkron yang menjalankan seluruh run (satu kali proses sinkronisasi penuh). Ia mengunci diri agar tidak ada dua run bersamaan, memeriksa sidik kode (penjaga manifes, Bagian 3.5), lalu bekerja bukan pada data produksi melainkan pada **salinan kandidat** di folder sementara `.staging/`. Sumber: `sync.py` (docstring dan fungsi `main()`).
2. **Data mentah dulu, baru diolah.** Setiap respons dari Garmin disimpan apa adanya (dengan sidik hash dan indeks) sebelum dinormalisasi ke `history.db`. Ini membuat setiap angka dapat ditelusur kembali ke respons asalnya. Sumber: `raw_store.py`; piagam `agents/data-ingestion.md`.
3. **Satu sumber kebenaran.** Semua hitungan membaca `history.db`; tidak ada hitungan yang membaca data mentah secara langsung, dan aplikasi Space tidak menghitung ulang apa pun — ia hanya menampilkan dan memformat. Ini jangkar A1. Sumber: `graph/graph.yaml` (jangkar A1; keputusan "tanpa edge" nomor 1, 2, dan 3).
4. **Gerbang sebelum terbit.** Snapshot kandidat tidak otomatis menjadi snapshot terbit. Ia harus lulus: validasi kontrak skema versi 7, suite tes pipeline (tes berkelas "blokir" tidak boleh gagal), pemeriksaan tanggal dan jumlah data (kode pemeriksaannya bernama G01–G04), pindai pola kredensial (K01), dan pemeriksaan integritas basis data kandidat. Bila ada yang gagal pada kelas blokir, kandidat dipindah ke folder karantina `blocked/` dan snapshot lama tidak berubah satu byte pun. Sumber: `sync.py` (fungsi `decide_and_promote` dan pemeriksaan Fase 4).
5. **Promosi atomik.** Bila lulus, penerbitan dilakukan dengan penggantian berkas secara atomik (`os.replace`): basis data kandidat menjadi basis data produksi pada satu titik commit, lalu snapshot diterbitkan dengan cara yang sama, bersama berkas pendampingnya (`chat_context.json`, `penanda_analisis.json`, `tests_payload.json`). Sumber: `sync.py`.
6. **Jalur permintaan agen dari Space.** Space bukan hanya pembaca. Tiga jalur permintaan dari user lewat Space yang terdokumentasi:
   - **Jurnal / life events** — catatan kejadian hidup harian (sakit, perjalanan, kafein sore, dan sebagainya) yang disimpan ke tabel `life_events` di `history.db` melalui modul `life_events.py` dengan validasi dari konfigurasi; catatan tertentu (hari sakit) dapat mengecualikan hari itu dari jendela baseline.
   - **Pengaturan** — perubahan kalibrasi dan konfigurasi lewat modul `config_store.py` yang menulis `config.json` secara terpusat dan berversi; perubahan kalibrasi hanya boleh dilakukan user (Human Gate, Bagian 8) dan berlaku mulai run berikutnya.
   - **Logger Konteks** — pencatatan konteks persepsi lewat percakapan chat dengan taksonomi dan jenjang konfirmasi ketat (rincian penuh di Bagian 6.4), yang pada akhirnya juga menulis ke `life_events` melalui jalur resmi yang sama, bukan jalur pintas.
   Space **tidak** menulis `history.db` atau snapshot secara langsung di luar alur-alur resmi ini; di graph, node aplikasi Space secara eksplisit tidak mempunyai edge tulis ke penulis riwayat atau perakit snapshot. Sumber: `graph/graph.yaml` (keputusan tanpa-edge nomor 3); `logger_konteks.py`; `life_events.py`; `config_store.py`.
7. **Jalur muat + tanda terima.** Setelah snapshot diterbitkan, aplikasi Space memuatnya lewat aksi bernama `saveSnapshotByRef`. Sesudah aksi itu berhasil, sisi Space menulis berkas kecil `tanda_terima_muat.json` berisi nomor sinkron (`syncId`), sidik SHA-256 snapshot, waktu muat, dan sumbernya. Sisi pipeline — modul siklus belajar `learning_cycle.py`, fungsi `cek_substrat` — membandingkan tanda terima itu dengan terbitan terakhir: bila terbitan lebih baru tanpa tanda terima yang cocok, ia menembakkan peringatan "terbit-belum-termuat" (kesalahan terdaftar E-21, lihat Bagian 10). Mekanisme ini lahir dari insiden nyata di mana snapshot sukses tidak termuat di aplikasi tanpa jejak kegagalan yang terlihat. Sumber: `learning_cycle.py`; `tanda_terima_muat.json`; `sync_status.json`.
8. **Chat AI berada di hilir gerbang.** Pertanyaan user di chat dirutekan secara deterministik **sebelum** model dipanggil (router 3 lapis, Bagian 6.2), model hanya menerima konteks terpilih dari snapshot terbit, dan draf jawaban diperiksa kembali oleh pagar fakta dan pemeriksa angka sebelum ditampilkan. Sumber: `graph/graph.yaml` (edge 20–25); `agents/ai-chat-guardrails.md`.

### 2.4 Dua pemicu yang hidup dan yang mati

- **Hidup:** tombol Perbarui di Space (pemicu bernama `manual`) — satu-satunya pemicu sinkron yang hidup di salinan saat ini.
- **Mati (dimatikan, bukan dihapus):** dua pemicu otomatis saat aplikasi dibuka — pemicu "data basi" (`dibuka`) dan pemicu "susulan pagi" (`otomatis-susulan`, mekanisme lama bernama Step 0.6a yang mengejar data tidur/HRV pagi). Keduanya dinonaktifkan lewat konfigurasi atas keputusan user D131-G tanggal 2026-12-03; mekanismenya tetap ada di kode dan hanya boleh hidup lagi lewat keputusan user baru. Sumber: `docs/INVENTARIS_PERILAKU_SALINAN.md`; `DECISIONS.md` (D131-G).

---

## 3. Lapisan Data

### 3.1 Sumber: Garmin Personal API

Satu-satunya sumber data kesehatan adalah **Garmin Connect Personal API** — jalur resmi Garmin untuk membaca data akun sendiri — yang diakses lewat modul `garmin_helper.py` melalui konektor khusus proyek ini. Tidak ada sumber data kesehatan lain, dan agen Data Ingestion dilarang menambah sumber baru. Sumber: `agents/data-ingestion.md`; `sync_status.json` (daftar `endpoints`: 13 jalur layanan Garmin yang dipanggil pada run terakhir, antara lain ringkasan harian, ringkasan tidur, HRV harian, dan daftar aktivitas).

Data yang diambil mencakup, antara lain: langkah, tidur (durasi dan skor), detak jantung (istirahat dan seri per menit), HRV, stres, Body Battery, respirasi (napas) saat bangun dan tidur, saturasi oksigen (SpO2), dan aktivitas olahraga beserta seri rinciannya. Batas jujurnya: ukuran yang tidak diekspos API tidak tersedia di sistem (lihat 1.4).

### 3.2 `history.db` — basis data riwayat

- Bentuk: basis data SQLite lokal satu berkas, bernama `history.db`.
- Isi: tabel harian (`daily`) dan aktivitas yang sudah dinormalisasi, ditambah tabel pendukung antara lain baseline, `life_events` (jurnal kejadian hidup), seri aktivitas, dan log sinkron.
- Rentang: data sejak **2026-10-01**. Pada keadaan terakhir yang terdokumentasi, basis data memuat **65 hari** (status finalitas run terakhir: total 65 hari, 61 berstatus final, 4 sementara). Sumber: `sync_status.json` (medan `finality`); `snapshot.json`.
- Peran: **sumber kebenaran tunggal** (jangkar A1). Penulis tunggalnya adalah jalur penyerapan (`history_store.py`); semua modul hitung membacanya secara baca-saja. Sumber: `graph/graph.yaml`; `history_store.py`.
- **Finalitas data.** Data Garmin untuk suatu hari dapat berubah sesudah hari itu berlalu (misalnya tidur yang terlambat tersinkron dari jam). Sistem menandai hari sebagai "final" atau "sementara" lewat mekanisme finalitas dua tahap di dalam run sinkron (fungsi `update_finality` di `history_store.py`, dijalankan sebelum dan sesudah pembangunan snapshot agar penghitungan status tidak naik dua kali dalam satu run). Sumber: `sync.py` (fase `finalitas1` dan `finalitas2`).

### 3.3 Fase-fase `sync.py`

Satu run sinkron (`sync.py`, 1.334 baris) berjalan dalam urutan tetap berikut. Nama fase di bawah sama persis dengan kunci catatan durasi fase di `sync_status.json`. Sumber: `sync.py`.

| Urutan | Fase / langkah | Apa yang terjadi |
|---|---|---|
| 0 | Pra-jalan | Tolak mulai bila ada deploy yang sedang berjalan (penanda `deploy_state.json` dengan proses hidup, kode keluar 3); nilai kunci lama (pengambilalihan D24.4 bila proses pemilik kunci sudah mati atau kunci berumur > 15 menit); ambil kunci eksklusif `sync.lock` (tunggu bawaan 120 detik; gagal → kode keluar 3) |
| 1 | Penjaga manifes D24 | Periksa sidik kode sebelum menulis data apa pun (lihat 3.5); gagal = berhenti, data tidak disentuh |
| 2 | Staging | Salin `history.db`, `config.json`, `snapshot.json`, `CHANGELOG.md`, `garmin_helper.py`, dan pohon `raw/` ke `.staging/` sebagai kandidat; semua fase berikut bekerja pada kandidat dengan satu jam acuan run yang sama (`asOf`) |
| 3 | `backfill` | Tarik data Garmin ke kandidat (`backfill_history.py`); kegagalan kelas sesaat (jaringan/server) dicoba ulang tepat 1× dalam run yang sama, kegagalan lain tidak |
| 4 | `finalitas1` | Perbarui status final/sementara hari-hari |
| 5 | `kelengkapan` | Hitung kelengkapan data harian (`completeness.py`) |
| 6 | `respirasi` | Isi data respirasi dari peta respons mentah terbaru |
| 7 | `baseline` | Hitung baseline 28 hari (`baselines.py`) |
| 8 | `build` | Rakit snapshot kandidat (`build_snapshot.py` → `snapshot.candidate.json`) |
| 9 | `ingestRaw` | Masukkan indeks data mentah run ini ke kandidat |
| 10 | `finalitas2` | Finalitas sekali lagi (pembangunan snapshot menulis ulang 14 hari terakhir) |
| 11 | `tes` (Fase 3) | Jalankan suite tes pipeline atas kandidat; hasil dibaca dari berkas payload tes, bukan dari teks keluaran; penanda lingkungan `GARMIN_GATE_KANDIDAT` menunjuk persis snapshot kandidat yang akan terbit |
| 12 | Gerbang (Fase 4) | Pemeriksaan blokir atas kandidat (lihat 3.4) |
| 13 | Keputusan akhir | Cabang BLOKIR atau cabang LULUS/promosi; lalu, apa pun hasilnya: hitung keputusan susulan pagi, tulis `sync_status.json` (semua teks kesalahan melewati penyuntingan rahasia `redact`), beri makan substrat belajar, lepas kunci |

Kode keluar: 0 = sukses (lulus atau lulus dengan peringatan); 1 = diblokir atau fase gagal; 3 = sinkron lain sedang berjalan atau deploy berlangsung. Kelas kegagalan dibedakan menjadi **sesaat** (penanda jaringan/server seperti HTTP 429, HTTP 5xx, timeout, putus koneksi) dan **deterministik** (selain itu). Sumber: `sync.py` (fungsi `classify_failure`).

### 3.4 Gerbang sinkron

Gerbang diputuskan dalam dua lapis di `sync.py`. Sumber: `sync.py`.

**Lapis 1 — dari hasil tes.** Setiap hasil tes berkelas `peringatan` yang berstatus WARN/FAIL masuk daftar peringatan; setiap tes berkelas `blokir` yang FAIL masuk daftar blokir. Hasil INFO tidak memengaruhi gerbang.

**Lapis 2 — pemeriksaan Fase 4 atas kandidat:**

| Kode | Pemeriksaan |
|---|---|
| G02 | Tanggal terbit kandidat (`generatedForDate`) harus sama dengan tanggal acuan run |
| G01 | Jumlah hari/aktivitas tidak boleh turun selama run, dan tidak boleh di bawah sinkron sukses terakhir |
| G03 | Tujuh medan ringkasan (digest) kandidat harus cocok dengan `history.db` |
| G04 | Kandidat harus tepat 14 hari sesuai jendela tanggalnya |
| K01 | Pindai kredensial: pola token JWT / `ApiKey …` / `Bearer …` pada kandidat dan berkas mentah (nilai rahasianya sendiri tidak disimpan) |
| — | Pemeriksaan integritas cepat basis data kandidat (`PRAGMA quick_check` harus "ok") |

**Keputusan** (fungsi `decide_and_promote`): bila daftar blokir tidak kosong → kandidat dihapus/dikarantina, snapshot target lama dipertahankan byte-per-byte, status "blokir". Bila kosong → terbitkan; status gerbang akhir "lulus" atau "lulus_dengan_peringatan".

**Karantina.** Kandidat yang diblokir dipindah ke folder `blocked/<tanggal-jam>-sync<nomor>/` beserta bukti karantinanya; retensi karantina maksimal 4 kandidat terakhir ditambah selalu menyimpan yang terakhir dari tiap kelas kegagalan. Bila kelas kegagalannya deterministik, keadaan "blocked" dicatat menetap di `sync_status.json` agar terlihat sampai run berikutnya. Sumber: `sync.py` (fungsi `pangkas_blocked`, `set_blocked`).

### 3.5 Manifes kode & penjaga D24

Agar tidak ada perubahan kode yang lolos tanpa proses deploy resmi, sistem memakai **manifes kode** (`code_manifest.json`): daftar sidik SHA-256 dari **68 berkas kode** (rincian di Bagian 4), ditambah satu sidik khusus `config.json#schema` — sidik atas **himpunan kunci** konfigurasi saja (rekursif, terurut, tanpa nilai), sehingga perubahan nilai konfigurasi yang sah lewat Pengaturan tidak memicu alarm, tetapi penambahan/penghapusan kunci konfigurasi tertangkap.

**Penjaga D24** (D24 = keputusan desain bernomor 24 yang menetapkan mekanisme ini) bekerja begini:

- Di awal **setiap** run sinkron, sebelum menulis data apa pun, `sync.py` memanggil pemeriksa manifes di `deploy_tools.py`: sidik byte-per-byte setiap berkas kode saat ini dibandingkan dengan manifes tersimpan.
- Bila tidak cocok (atau manifes hilang/tidak terbaca): run berhenti dengan status gagal, gerbang "blokir", alasan tertulis "Kode produksi berubah di luar deploy (manifest D24)", kelas kegagalan deterministik, penanda blokir `MANIFEST` — dan `history.db` serta `snapshot.json` **tidak disentuh sama sekali**.
- Sisi penulisan: manifes hanya ditulis ulang oleh gerbang deploy resmi `deploy_tools.py gate`, yang urutannya adalah: kunci deploy → pindai pemotongan berkas → suite tes pipeline penuh → harness uji dari direktori asing → harness mutasi → tulis manifes baru (langkah terakhir dilewati pada mode uji kering `--dry-run`).

Sumber: `sync.py` (bagian berlabel "D24.1"); `deploy_tools.py` (fungsi `check_manifest`, `compute_manifest`, `config_schema_fingerprint`); `code_manifest.json`. Catatan terverifikasi: `deploy_tools.py` sendiri **tidak** termasuk dalam 68 berkas yang dimanifestkan — ia adalah penulis/pemeriksa manifesnya.

### 3.6 Tanda terima muat

- **Ditulis oleh:** sisi Space/aplikasi — sesudah aksi `saveSnapshotByRef` berhasil, Space menulis `tanda_terima_muat.json` di rumah pipeline dengan kontrak empat medan: `syncId`, `snapshotSha256`, `dimuatPada`, `sumber: "saveSnapshotByRef"`.
- **Dibaca oleh:** sisi pipeline — `learning_cycle.py` (fungsi `cek_substrat`) membandingkan tanda terima dengan terbitan terakhir di `sync_status.json`. Cocok bila `syncId` dan sidik snapshot sama persis. Terbitan lebih baru tanpa tanda terima cocok menembakkan peringatan "TERBIT-BELUM-TERMUAT" (kesalahan terdaftar E-21).
- Fungsi pembaca ini **gagal-lunak**: kegagalannya tidak menggagalkan run sinkron.
- **Keadaan terakhir:** tanda terima cocok dengan terbitan terakhir — sinkron nomor 69, sidik sama persis, dimuat ±7 detik sesudah run selesai (run selesai 17:16:50 WIB, tanda terima 17:16:57 WIB, 2026-12-04). Sumber: `tanda_terima_muat.json`; `sync_status.json`; `learning_cycle.py`.

### 3.7 Snapshot: skema versi 7 dan daftar blok

Hasil akhir setiap run adalah `snapshot.json` — satu berkas JSON yang memuat semua yang boleh ditampilkan Space. Kontrak bentuknya dijaga oleh `schema_contract.py` (2.194 baris): validator murni `validate_snapshot` yang mengembalikan daftar pelanggaran (kosong = sah) tanpa membaca berkas apa pun.

- **Versi skema saat ini: 7** (`schemaVersion == 7` wajib pada mode "full"). Riwayat versi tercatat di docstring kontrak: v2 sampai v7 lahir dari langkah-langkah pengembangan bertahap, dan perluasan tambalan (patch) sesudah v7 mempertahankan nomor versi 7.
- Snapshot terbitan terakhir mempunyai **53 kunci tingkat atas**. Sumber: `snapshot.json` (dibaca dengan pengurai JSON; nama kunci saja).
- Kontrak membedakan **blok inti/wajib** dan **blok aditif-opsional** (divalidasi hanya bila hadir; snapshot lama tanpa blok itu tetap sah). Kontrak memeriksa blok yang disebutnya — ia bukan daftar tertutup: snapshot nyata memuat kunci tambahan yang tidak dibantah kontrak.

**Blok inti / wajib pada versi 7** (sumber: `schema_contract.py`):

`schemaVersion`, `asOf` (waktu acuan), `generatedForDate` (tanggal terbit untuk), `rangeStart`/`rangeEnd` (jendela 14 hari), `days` (hari-hari), `activities`, `activityDetails`, `atAGlance` (ringkasan sepintas), `layers` (konteks 3 lapis), `config`, `followup` (keputusan susulan), `completenessSummary`, `insights`, `olahragaInfo`, `syncLog`, `syncLogEndpoints`, `pipelineTests`, `baselines`, `lifeEvents`, `physicalStrainNeuralRecovery` (beban fisik & pemulihan saraf), `ambientStrain` (beban di luar olahraga), `sportsSummary7d`, `healthRecords`, `monthlyAggregates` (agregat bulanan), `dailyHistoryCompact`, `aiGuardrails` (pagar fakta AI).

**Blok aditif-opsional** (sumber: `schema_contract.py`):

`fiturGelombang1`, `wawasanAtAGlance`, `penghubungKejadian`, `polaWawasan`, `pitaHrv`, `hrMalam`, `kerataanMinggu`, `konteksChat`, `analisisPascaOlahraga`, `kartuHarian`.

**Blok lain yang hadir di snapshot terbitan terakhir** (sumber: `snapshot.json`): `bebanLatihan`, `briefMalam`, `garminTimeZone`, `healthspan`, `kecerdasanLari`, `kesiapan`, `keyInfo`, `konteksHidup`, `measurementSystem`, `ownerFullName`, `pelatihTidur`, `radarAnomali`, `rencanaAdaptif`, `seriAktivitasInfo`, `stresResiliensi`, `syncGate`.

Ukuran snapshot terbitan terakhir: 311.911 byte. Sumber: `sync_status.json` (medan `snapshotBytes`).

---

## 4. Kode

### 4.1 Peta modul dari manifes

Peta resmi kode adalah `code_manifest.json`: **68 berkas**, masing-masing dengan sidik SHA-256 atas isi byte-nya, ditambah sidik skema konfigurasi (lihat 3.5). Pengelompokan berikut mengikuti fungsi tiap berkas sebagaimana tertulis di docstring/komentar berkas dan di `deploy_tools.py`; tiap berkas muncul satu kali. Sumber seluruh bagian ini: `code_manifest.json`; `deploy_tools.py`.

**Penyerapan data (10 berkas)**

| Berkas | Fungsi |
|---|---|
| `sync.py` | Satu perintah sinkron deterministik: kunci → manifes → staging → fase → gerbang → promosi/blokir |
| `backfill_history.py` | Penarikan (backfill) basis data riwayat dari Garmin Personal API |
| `garmin_helper.py` | Pembantu akses Garmin Connect Personal API |
| `history_store.py` | Penyimpanan riwayat: SQLite lokal berisi riwayat penuh |
| `raw_store.py` | Penyimpanan respons API mentah |
| `completeness.py` | Status kelengkapan data harian |
| `respirasi_backfill.py` | Backfill & ekstraksi respirasi dari payload mentah |
| `activity_series_backfill.py` | Backfill seri rincian aktivitas |
| `build_snapshot.py` | Menyusun snapshot ringkas untuk Space |
| `followup.py` | Keputusan sinkron susulan pagi (fungsi murni) |

**Hitungan / baseline (14 berkas)**

| Berkas | Fungsi |
|---|---|
| `baselines.py` | Mesin baseline pribadi 28 hari |
| `beban_trimp.py` | Beban latihan & strain lintas cabang (TRIMP Banister, ATL/CTL/TSB — lihat Bagian 5) |
| `kesiapan.py` | Skor Kesiapan Harian |
| `pelatih_tidur.py` | Pelatih Tidur & kualitas pemulihan malam |
| `strain_recovery.py` | Beban fisik & pemulihan saraf |
| `ambient_strain_v2.py` | Beban di luar olahraga, cara baru |
| `sports_summary.py` | Ringkasan olahraga 7 hari |
| `healthspan.py` | Peta jangka panjang / rentang sehat |
| `rencana_adaptif.py` | Rencana Adaptif 7 hari |
| `stres_resiliensi.py` | Stres & Resiliensi |
| `kecerdasan_lari.py` | Kecerdasan Lari |
| `wave1_features.py` | Fitur-fitur gelombang pengembangan pertama |
| `hr_malam.py` | Detak jantung malam dari seri per menit |
| `kerataan_minggu.py` | Kerataan (monotony) minggu latihan |

**Pola / wawasan (11 berkas)**

| Berkas | Fungsi |
|---|---|
| `insight_engine.py` | Mesin wawasan ringkasan sepintas |
| `pola_wawasan.py` | Pola wawasan (keluarga W, Bagian 5) |
| `pita_hrv.py` | Pita HRV pribadi |
| `penghubung_kejadian.py` | Mesin Penghubung Kejadian (keluarga P, Bagian 5) |
| `periksa_pola.py` | Pemeriksa pola — gerbang statistik untuk pola terbit |
| `titik_perubahan.py` | Pemindai titik perubahan (memakai pustaka ruptures) |
| `analisis_pasca_olahraga.py` | Analisis pasca-olahraga + siklus analisis agen AI Engineer & Insight |
| `kartu_harian.py` | Kartu Harian "hari ini sebaiknya bagaimana", sisi pipeline |
| `brief_malam.py` | Brief Malam pasif |
| `konteks_hidup.py` | Konteks Hidup |
| `life_events.py` | Jurnal konteks harian / kejadian hidup |

**Radar / konformal — termasuk tahap bayangan (12 berkas)**

| Berkas | Fungsi |
|---|---|
| `radar_anomali.py` | Radar Anomali (Bagian 5) |
| `kalibrasi_radar.py` | Kalibrasi laju dasar radar (tahap pengukuran) |
| `konformal_radar.py` | Kalibrasi nilai-p konformal atas skor radar (tahap ukur) |
| `konformal_geser_bayangan.py` | Pengukuran cakupan konformal tahan-geser (bayangan) |
| `cusum_bayangan.py` | Penjaga pergeseran kecil menetap CUSUM/EWMA (bayangan) |
| `ess_bayangan.py` | Ukuran sampel efektif / ESS (bayangan) |
| `pola_bayangan.py` | Bingkai deviasi + profil jeda waktu pola (bayangan) |
| `ebm_bayangan.py` | Model kaca aditif EBM (bayangan bersyarat) |
| `moment_bayangan.py` | Uji model fondasi deret waktu MOMENT (bayangan) |
| `tabpfn_bayangan.py` | Uji model TabPFN (bayangan) |
| `profil_bentuk.py` | Matrix profile pada deret detak (bayangan) |
| `refleksi_usulan.py` | Refleksi multi-trajektori + peringkat konsensus usulan |

Kata **bayangan** di seluruh dokumen ini berarti: dihitung dan dicatat untuk dinilai, tetapi **tidak ditampilkan ke user dan tidak memengaruhi keputusan resmi apa pun**. Ia adalah mekanisme uji-aman sebelum sebuah metode boleh diusulkan menjadi resmi.

**Chat (4 berkas):** `chat_context.py` (berkas konteks chat padat), `ai_guardrails.py` (pagar statistik deterministik untuk konteks AI), `cek_angka.py` (pemeriksa angka pasca-jawaban + jejak sumber), `rubrik_chat_qa.py` (perkakas penilaian mutu naratif chat).

**Laporan (2 berkas):** `report_engine.py` (mesin laporan PDF), `report_venv.py` (jembatan pemanggilan lingkungan Python laporan).

**Logger / konteks (6 berkas):** `logger_konteks.py` (Logger Konteks Persepsi), `ukur_ekstraksi.py` (penilai mutu ekstraksi logger), `konteks_bayangan.py` (konteks terkonfirmasi sebagai peubah penjelas, bayangan), `kesenjangan_bayangan.py` (indeks kesenjangan persepsi, bayangan), `cuaca_konteks.py` (konteks cuaca malam), `cuaca_uji.py` (uji hubungan cuaca malam dengan tidur).

**Belajar / swabelajar (1 berkas):** `learning_cycle.py` — mesin siklus belajar Lapis S: log run, registri kesalahan, papan skor, digest antar-agen, cek substrat termasuk tanda terima muat.

**Tes (3 berkas):** `tests_pipeline.py` (tes regresi pipeline), `tests_report.py` (tes mesin laporan PDF), `tests_hermetik.py` (lapisan tes hermetik — tes perilaku inti dari contoh data beku/fixtures, tanpa bergantung keadaan live).

**Perkakas (5 berkas):** `config_store.py` (penulis/pembaca `config.json` terpusat berversi), `schema_contract.py` (cermin kontrak skema snapshot), `query_history.py` (kueri historis baca-saja atas `history.db`), `health_records.py` (perintah baris untuk rekam medis MCU/lab tervalidasi), `stat_venv.py` (jembatan pemanggilan lingkungan statistik: ruptures + pingouin).

Jumlah: 10 + 14 + 11 + 12 + 4 + 2 + 6 + 1 + 3 + 5 = **68 berkas**. Sumber: `code_manifest.json`.

### 4.2 Konfigurasi & kalibrasi beku

Konfigurasi hidup di `config.json`, ditulis hanya lewat `config_store.py`, dan saat ini bernomor **versi 9** (`meta.config_version = 9`, diperbarui 2026-12-04 12:50 WIB; alasan tercatat: penambahan empat preset kelas taksonomi logger konteks, sehingga total preset kejadian hidup menjadi 13). Sumber: `config.json`.

Empat nilai kalibrasi pribadi yang **dibekukan** — hanya boleh berubah lewat keputusan eksplisit user, dan alasannya adalah agar seluruh hitungan tetap dapat dibandingkan antarwaktu dan tidak "disesuaikan" diam-diam agar hasil terlihat baik:

| Kunci konfigurasi | Nilai | Makna awam |
|---|---|---|
| `pribadi.hrMaks` | **195** | Detak jantung maksimum pribadi (denyut per menit) — penyebut rumus beban latihan |
| `pribadi.hrOutlierBatas` | **200** | Batas pencilan detak: bacaan di atas ini dianggap kesalahan sensor, bukan data |
| `kelengkapan.siang_standar_jam` | **7,0** | Jam pemakaian jam tangan siang hari yang dianggap "standar" untuk menilai kelengkapan data siang (kunci ini berada di blok `kelengkapan` di berkas, bukan blok `pribadi`) |
| `pribadi.kebutuhanTidurJam` | **8** | Kebutuhan tidur dasar (jam) — pembanding skor tidur dan ambang batas maksimum skor kesiapan |

Sumber: `config.json`. Nilai penting lain yang tercatat: baseline memakai jendela 28 hari, sampel minimum 14, faktor MAD 1,4826 (lihat Bagian 5); format angka Indonesia (desimal koma, ribuan titik) dan zona waktu `Asia/Jakarta`; susulan pagi dibatasi sampai pukul 10:00, interval 30 menit, maksimal 4 percobaan. Dalam berkas konfigurasi yang dibaca pemeriksa bukti, **tidak ditemukan** kunci berisi kunci API/token/kata sandi. Sumber: `config.json` (ekstrak bukti kode & sinkron, bagian "Yang tidak ditemukan").

### 4.3 Modul Space — garis besar

Kode aplikasi Space hidup terpisah di luar folder pipeline ini, sehingga ekstrak bukti untuk dokumen ini **tidak membaca kode Space secara langsung**; fakta tentang Space di dokumen ini berasal dari dokumen proyek (`docs/INVENTARIS_PERILAKU_SALINAN.md`, `docs/SISTEM_MULTIAGEN.md`) dan dari kontrak yang ditegakkan sisi pipeline. Yang dapat dinyatakan dengan aman:

- Space adalah aplikasi web (di platform Space Muse) yang membaca `snapshot.json` terbit, `chat_context.json`, dan berkas pendamping lain; ia menyajikan dashboard, ringkasan sepintas, detail aktivitas, tren, jurnal, Diagnostik, dan Pengaturan.
- Space menjalankan aksi-aksi server terbatas: memuat snapshot dan menulis tanda terima muat (`saveSnapshotByRef`), memicu sinkron manual, menyimpan jurnal/logger lewat alur resmi, mengubah Pengaturan lewat `config_store`, dan melayani chat AI dengan konteks terpilih.
- **Daftar tab Space yang lengkap dan resmi tidak ditemukan** di kedua dokumen sumber yang diperiksa pemeriksa bukti — auditor yang membutuhkan daftar tab persis harus memintanya dari kode Space atau inventaris Space, bukan dari dokumen ini. Sumber: ekstrak bukti Space & chat, bagian 7 ("TIDAK DITEMUKAN").

---

## 5. Statistik & Hitungan

Bagian ini adalah jantung kepercayaan sistem. Prinsipnya satu: **angka dihitung kode; gerbang statistik tertulis yang memutuskan apakah sebuah temuan boleh terbit; metode baru selalu masuk lewat keadaan bayangan dulu.**

### 5.1 Baseline — nilai pembanding pribadi

Modul: `baselines.py`. Sumber seluruh sub-bagian ini: `baselines.py`; `config.json`; `snapshot.json`.

- **Metode:** baseline (nilai "biasanya" untuk satu ukuran tubuh) adalah **median** (nilai tengah) dari jendela **28 hari kalender sebelum** tanggal target (tanggal target sendiri tidak termasuk). Penyebaran diukur dengan MAD (*median absolute deviation*, simpangan mutlak median) yang diskalakan: `sd_robust = MAD × 1,4826`. Rentang normal = baseline ± sd_robust. Skor penyimpangan dinyatakan sebagai **z robust**: `z = (nilai target − baseline) / sd_robust` — berapa "simpangan kokoh" nilai hari ini dari kebiasaan user sendiri.
- **Kecukupan data:** sampel minimum 14 hari (`minSampel`). Bila jumlah hari sah kurang dari itu, statusnya "kalibrasi": z tidak dihitung (NULL) dan tidak ada peringatan penyimpangan. Sistem lebih memilih diam daripada memberi peringatan dari data tipis.
- **Saringan hari sah — per metrik.** Awalnya hanya hari dengan siang penuh/standar dan status final yang boleh masuk jendela. Sejak perbaikan SI-18 (keputusan D142-G; SI = nomor usulan perbaikan, lihat Bagian 10) saringannya menjadi per metrik: semua metrik wajib berstatus final dan tidak dikecualikan jurnal; metrik **malam** (HRV, detak istirahat, tidur, respirasi) lolos bila malamnya sah (tidur utama tercatat), tanpa digerbang status siang; metrik **siang** (stres) tetap wajib siang penuh/standar.
- **Pengecualian hari sakit.** Tanggal yang di jurnal `life_events` ditandai `kecualikan_baseline = 1` (misalnya hari sakit) dikeluarkan dari jendela baseline, agar hari sakit tidak menggeser arti "normal". Bila tabel jurnal belum ada, tidak ada pengecualian.
- **Metrik aktif (5):** HRV, detak jantung istirahat (RHR), tidur, stres, respirasi.
- **Baseline detak malam** (`hr_malam.py`, usulan SI-26): detak jantung selama tidur dibaseline-kan dengan cara yang sama (median malam-malam sah 28 hari sebelumnya), dengan gerbang mutu per malam: seri detak ≥ 30 titik dalam jendela tidur, rentang titik pertama–terakhir ≥ 80% durasi jendela, celah antartitik terbesar ≤ 30 menit. **Keadaan terakhir: belum aktif penuh** — malam valid untuk baseline baru 13 dari minimum 14, sehingga median dan simpangannya masih kosong (null) di snapshot, walaupun malam target terakhir sendiri lolos (median 54,0 bpm, 140 titik, cakupan 99,8%). Sumber: `snapshot.json` (blok `hrMalam`).

### 5.2 Mesin pola keluarga W — `polaWawasan`

Modul: `pola_wawasan.py`; pemeriksa gerbangnya: `periksa_pola.py`. Sumber: kedua berkas itu; `snapshot.json`.

Keluarga W adalah pola-pola hubungan antarukuran (korelasi) yang dihitung ulang secara langsung dari `history.db` setiap run, memakai korelasi peringkat **Spearman** (mengukur konsistensi arah hubungan, bukan kelurusannya). Sebuah pola W hanya boleh **terbit** (tampil sebagai temuan) bila lulus **gerbang statistik DAN ambang lama sekaligus** — semua syarat berikut wajib:

1. Selang kepercayaan **95%** korelasinya **tidak menyentuh 0** (arah hubungan dapat dipastikan tandanya);
2. Nilai-p sesudah koreksi **FDR** (laju penemuan palsu, *false discovery rate*) **< 0,05** dalam **keluarga 30 uji**. Koreksinya memakai metode **Benjamini–Hochberg**: karena 30 pola diuji sekaligus, sebagian "temuan" akan tampak meyakinkan hanya karena kebetulan; koreksi ini mengendalikan proporsi penemuan palsu yang diharapkan di antara yang diterbitkan;
3. Besar hubungan `|Spearman| ≥ 0,30`;
4. Jumlah pasangan data `n ≥ 20`.

Bila perangkat gerbang tidak tersedia saat run, pola baru berstatus "BELUM DIPERIKSA" dan tertahan; pola yang sudah terbit tidak dicabut oleh ketidaktersediaan itu.

**Hitungan terakhir** (rentang 2026-10-01 s.d. 2026-12-04, 65 hari): **diuji 30, terbit 11, ditahan 19** — dan ke-19 yang ditahan itu ditahan oleh gerbang statistik (ditahan-ambang-lama: 0), dengan gerbang tersedia. Sumber: `snapshot.json` (blok `polaWawasan`).

### 5.3 Mesin penghubung kejadian keluarga P — `penghubungKejadian`

Modul: `penghubung_kejadian.py`. Sumber: berkas itu; `snapshot.json`.

Keluarga P menguji hubungan **antarhari dengan jeda satu hari** — misalnya apakah kejadian hari ini berhubungan dengan keadaan besoknya. Prototipe asalnya merumuskan 17 hubungan pasangan; modul live menghitung dari `history.db` dengan Spearman peringkat manual (Python murni) plus uji banding kelompok, dan sejak keputusan D109-G penegakan keras gerbang statistik yang sama seperti keluarga W berlaku: lolos ambang lama saja **tidak cukup**.

Ambang terbit (semua wajib):

- total pasangan `n ≥ 20`; jumlah per kelompok `n ≥ 8`;
- `|Spearman| ≥ 0,30`;
- selisih median antarkelompok mencapai **ambang praktis** per ukuran hasil — ambang "berarti dalam kehidupan nyata", bukan hanya berarti secara statistik: detak istirahat 1 bpm; HRV 3 ms; tidur 0,3 jam; stres 2 poin; Body Battery 3 poin; langkah 500.

Perancu: tanggal sakit yang dikecualikan baseline dikeluarkan dari pasangan sebagai tanggal prediktor. Catatan snapshot terakhir menyatakan jurnal masih kosong sehingga belum ada hari yang dikeluarkan atas dasar itu.

Satu pola telah **dipensiunkan**: P5, dipensiunkan 2026-12-03 (usulan SI-21, keputusan D142-G) setelah hitung ulang atas 62 pasangan memberi rho −0,134 dengan nilai-p terkoreksi FDR 0,363 — bukti yang terlalu lemah untuk tetap terbit.

**Hitungan terakhir:** **diuji 16, terbit 10, ditahan 6**; yang ditahan oleh gerbang: 0 (keenamnya ditahan ambang lama), gerbang tersedia. Angka "diuji 16" — bukan 17 dari prototipe — konsisten dengan pensiunnya P5. Sumber: `snapshot.json` (blok `penghubungKejadian`).

### 5.4 Radar anomali & kalibrasi konformal

Modul: `radar_anomali.py`; kalibrasi: `kalibrasi_radar.py`; konformal: `konformal_radar.py`. Sumber: ketiga berkas itu; `snapshot.json`; berkas kalibrasi di `docs/learning/`.

**Cara kerja radar.** Lima sinyal penyimpangan dihitung dari data turunan harian (atau z cadangan dari jendela 28 hari):

1. detak istirahat naik: z > +1,5;
2. HRV turun: z < −1,5;
3. napas tidur naik: z > +1,5;
4. SpO2 rata-rata < 90;
5. jam nadir (titik terendah detak malam) bergeser larut melewati rata-rata + 1,5 × simpangan baku jam nadir 14 malam sebelumnya.

**Aturan status:** ≥ 2 sinyal aktif **dan** kemarin tidak ada olahraga berat → **"waspada"**; tepat 1 sinyal (atau ≥ 2 tetapi kemarin olahraga berat, maksimal "pantau") → **"pantau"**; 0 sinyal → **"tenang"**. Blok radar selalu memuat catatan bahwa ini **bukan diagnosis**. Status terakhir terbit (target 2026-12-04): "tenang", 0 sinyal aktif, SpO2 96,0.

**Laju dasar terkoreksi** (pengukuran usulan SI-38, berkas `docs/learning/RADAR_KALIBRASI.json`): dari 64 hari — **tenang 48, pantau 13, waspada 3**. Laju per 30 hari: pantau 6,1; waspada 1,4; gabungan peringatan 16 kali (7,5 per 30 hari). Catatan jujur substratnya: jurnal kejadian dan catatan lab masih kosong, jadi laju "diikuti kejadian jurnal/lab" terbaca 0 karena basisnya belum terisi — bukan karena terbukti tidak ada hubungan.

**Kalibrasi konformal** (usulan SI-44, modul `konformal_radar.py`): metode statistik yang mengubah skor ketidakwajaran menjadi nilai-p konformal — `p = (1 + jumlah hari kalibrasi yang skornya ≥ skor hari ini) / (jumlah hari kalibrasi + 1)` — lalu menerapkan prosedur Benjamini–Hochberg pada dua taraf, q = 0,10 dan q = 0,20. Hasil pengukuran (`docs/learning/KONFORMAL_RADAR.json`): **0 hari terflag** pada kedua taraf, baik dengan metode tinggalkan-satu (LOO) maupun berurutan (0 dari 49 hari dinilai). Hari dengan skor teratas (2026-12-02) berskor 5,26 dengan p konformal 0,0159 dan status radar "pantau". Mode substrat ini masih **"pengukuran"** dan **tidak tampil ke user** (`tampilKeUser: false`) — belum menjadi syarat atau label resmi. Lebih jauh: tahap pemakaian konformal sebagai label resmi telah **ditolak user untuk sekarang** (keputusan D166-G, 2026-12-04), dengan penanda tinjau ulang di sekitar 90 hari data (±29 Desember 2026). Sumber: `docs/learning/IMPROVEMENT_PROPOSALS.md` (entri SI-44).

**Perbaikan tes T136 — dua mode & catatan informatif.** T136 adalah tes pipeline yang memeriksa blok radar. Perbaikan terbarunya (usulan SI-76, keputusan D168-G, Bagian 11 dan 12) membuat tes ini bekerja dalam dua mode berlabel:

- **Mode gerbang** (saat tes berjalan di dalam gerbang sinkron, ditandai penanda lingkungan `GARMIN_GATE_KANDIDAT`): tes membandingkan blok radar snapshot **kandidat yang akan terbit** melawan hitungan segar atas basis data kandidat. Didahului prasyarat identitas (sub-cek e0) yang **gagal-tertutup**: kandidat yang tidak terverifikasi identitasnya membuat tes GAGAL dengan bunyi yang jelas — tes tidak pernah diam-diam beralih memeriksa snapshot tersimpan.
- **Mode live** (tanpa penanda): perilaku persis seperti sebelum perbaikan — snapshot tersimpan melawan hitungan segar.
- **Sub-cek (f) — informatif, khusus mode gerbang:** menghitung perbandingan lama (terbitan sebelumnya vs hitung segar atas data kandidat). Ketidakcocokannya menjadi **catatan** pada hasil tes, disalin `sync.py` ke `sync_status.json` terpisah dari daftar peringatan, dan **tidak pernah membuat T136 gagal**. Maksudnya: sinyal bahwa Garmin merevisi riwayat lama (yang masih lolos ambang wajar) tetap tercatat dan terlihat, tanpa membunyikan gerbang.

Sumber: `tests_pipeline.py` (fungsi `test_t136`); `docs/research/PENERAPAN_SI76_RANCANGAN_A_2026-12-04.md`.

### 5.5 Skor Kesiapan (M1) dan beban latihan TRIMP

**Kesiapan** (`kesiapan.py`) adalah skor 0–100 gabungan lima komponen, masing-masing diskalakan 0–100 dan dijepit:

| Komponen | Rumus ringkas | Bobot |
|---|---|---|
| HRV | 50 + 15 × z(HRV) | **0,35** |
| Detak istirahat | 50 − 15 × z(RHR) | **0,20** |
| Tidur | 100 × min(1, aktual/kebutuhan) − penalti utang (2 poin per jam utang 7 hari, maks 20) | **0,25** |
| Beban | 100 bila rasio beban akut:kronis (ACWR) 0,8–1,3; 80 bila < 0,8; turun linear ke 0 pada ACWR 2,0 | **0,15** |
| Respirasi | 50 − 15 × z(respirasi); bila absen, bobotnya pindah ke HRV | **0,05** |

Skor akhir = 0,35·HRV + 0,20·RHR + 0,25·Tidur + 0,15·Beban + 0,05·Resp. **Batas maksimum 33:** bila tidur < 50% kebutuhan dasar (kebutuhan beku 8 jam → ambang 4,0 jam) **atau** z(HRV) terjepit < −2, skor total tidak boleh melebihi 33 berapa pun komponen lainnya. Zona: Hijau 67–100, Kuning 34–66, Merah 0–33. Skor-z komponen dijepit pada −3..+3. Verifikasi snapshot terakhir: bobot terpakai persis seperti tabel, skor 52, zona Kuning. Sumber: `kesiapan.py`; `snapshot.json` (blok `kesiapan`).

**Beban latihan TRIMP** (`beban_trimp.py`): TRIMP Banister adalah ukuran beban latihan klasik yang menimbang durasi dengan intensitas detak jantung relatif terhadap detak maksimum pribadi (**beku 195**) dan detak istirahat: `HRr = (HR − HR istirahat)/(HR maks − HR istirahat)`; `TRIMP = Σ menit × HRr × 0,64 × e^(1,92 × HRr)`. Dari TRIMP harian dihitung ATL (beban akut, rata-rata bergerak eksponensial berkonstanta 7 hari), CTL (beban kronis, 42 hari), TSB = CTL − ATL (keseimbangan stres latihan), dan ACWR versi blueprint (rata-rata TRIMP 7 hari ÷ 28 hari). Sumber angka per sesi selalu dilabeli asalnya — `"seri"` (dari seri detak), `"rata-rata"` (dari rata-rata), atau `"tanpa-hr"` — dan sesi tanpa detak menghasilkan TRIMP kosong (None), **bukan 0**, agar "tidak terukur" tidak terbaca sebagai "tidak berbeban". Sumber: `beban_trimp.py`.

### 5.6 EBM — model kaca (bayangan)

EBM (*Explainable Boosting Machine*, dari pustaka InterpretML) adalah model pembelajaran mesin berbentuk aditif yang dapat dijelaskan komponen per komponen — "model kaca", lawan dari model kotak-hitam. Di sistem ini ia **hanya bayangan**: berjalan lokal di lingkungan Python terisolasi, tidak terbit, tidak tampil. Syarat kelayakannya tertulis: fitur ≤ 4 (dipakai 3), tanpa interaksi antarfitur, laju belajar 0,02, validasi tinggalkan-satu (LOO) penuh, dan ia hanya "layak" bila kesalahan rata-rata mutlaknya (MAE) pada validasi LOO **mengalahkan dua pembanding sekaligus**: pembanding belah-median dan pembanding regresi linear. Sumber: `ebm_bayangan.py`; `docs/learning/EBM_BAYANGAN.json`.

Hasil bayangan terakhir:

| Pasangan yang diuji | n | MAE EBM | MAE linear | MAE belah-median | Vonis |
|---|---|---|---|---|---|
| Tidur → Body Battery tertinggi hari itu | 62 | **8,009** | 13,582 | 16,226 | **Layak** |
| Beban → HRV malam berikut | 62 | 7,222 | 7,027 | — | **Tidak layak** (kalah dari linear) |

Artinya: EBM terbukti lebih baik hanya untuk satu dari dua pasangan, dan itu pun baru bukti bayangan — bukan izin pakai.

### 5.7 Matrix profile — profil bentuk (bayangan)

Modul `profil_bentuk.py` (usulan SI-45) menghitung *matrix profile* eksak pada deret detak jantung intra-hari: untuk setiap potongan deret sepanjang 15 sampel (= 30 menit, jeda sampel 120 detik), dicari potongan paling mirip dengannya di hari yang sama (jarak ternormalisasi-z). Potongan yang **paling tidak punya kemiripan** disebut **diskord** (segmen paling tidak biasa hari itu); yang paling berulang disebut motif. Cakupan substrat: 64 hari, 33.744 titik detak. Statusnya bayangan — bukan sinyal resmi.

Tiga diskord teratas yang tercatat:

1. **2026-10-13 pukul 08:58–09:26, skor 4,07** (tetangga terdekatnya pukul 15:24–15:52);
2. 2026-11-10 pukul 01:12–01:40, skor 4,0;
3. 2026-10-01 pukul 19:22–19:50, skor 3,96.

Verifikasi silang substratnya lolos: hitung kasar dobel-loop independen memberi selisih profil maksimum ~3,1 × 10⁻¹⁵, dan uji diskord tertanam (segmen anomali yang sengaja ditanam) tertangkap. Sumber: `profil_bentuk.py`; `docs/learning/PROFIL_BENTUK.json`.

### 5.8 Substrat bayangan — daftar lengkap & statusnya

Selain EBM dan matrix profile, sistem memelihara sederet substrat bayangan — pengukuran percobaan yang dicatat di `docs/learning/` — masing-masing dengan vonis jujurnya. Satu baris per substrat; sumber tiap baris adalah berkas yang disebut.

| Substrat | Berkas | Status / vonis |
|---|---|---|
| CUSUM (penjaga pergeseran kecil menetap) | `CUSUM_BAYANGAN.json` | **Belum lolos** kalibrasi; ambang terpilih masih kosong. Ia sepakat dengan titik perubahan rujukan (ruptures) untuk detak istirahat 2026-11-19, tetapi alarm pada ambang longgar tidak terkonfirmasi (nilai-p terkoreksi 0,1297 / 0,0648) |
| ESS (ukuran sampel efektif) | `ESS_BAYANGAN.json` (SI-32) | Bayangan, tidak mengubah vonis resmi. 46 pola diperiksa, 22 lolos gerbang, 21 terbit kini; **2 pola akan berubah vonis** bila ESS diterapkan (satu pola P dan satu pola W). Rumus: `nEfektif = n × (1−rho)/(1+rho)` — menghukum pola yang pasangan datanya saling berkorelasi waktu |
| EBM (model kaca) | `EBM_BAYANGAN.json` (SI-46) | Campuran — lihat 5.6 |
| MOMENT (model fondasi deret waktu) | `MOMENT_BAYANGAN.json` (SI-47) | **Gugur** — kesepakatan Spearman rata-rata 0,4968 < ambang 0,5 (tidak dibulatkan ke atas); waktu hitungnya sendiri lolos batas |
| Pola — bingkai deviasi & profil jeda | `POLA_BAYANGAN.json` (SI-35 + SI-41) | Bayangan, menunggu keputusan. Dari 46 pola: 39 terhitung, 0 berbalik arah, 2 menguat, 3 melemah, 21 lolos bayangan deviasi; profil jeda: 31 diprofilkan, 19 berpuncak di jeda basis, 12 tidak |
| Konformal radar | `KONFORMAL_RADAR.json` (SI-44) | Pengukuran selesai, 0 hari terflag — lihat 5.4; tidak dipakai resmi |
| Konformal geser | `KONFORMAL_GESER_BAYANGAN.json` (SI-68) | Pengukuran bayangan terhadap target cakupan 90%: pada 50 hari evaluasi bergulir, cakupan varian dasar 96,0% (48/50), bobot kemiripan 96,0%, jendela pendek 94,0%; pada potongan lintas-rezim hanya 4 hari evaluasi dengan cakupan 75,0% — dibaca substrat sendiri sebagai petunjuk kasar, bukan bukti. Vonis lulus/gugur eksplisit: **tidak ditemukan** di berkasnya (hanya memuat pengukuran) |
| Konformal keragaman (set kalibrasi beragam) | `KONFORMAL_KERAGAMAN_BAYANGAN.json` | **Tidak terbukti lebih baik** — kesimpulan tertulisnya persis itu: set kalibrasi beragam justru berjarak 7,73 poin dari target vs 0,91 poin untuk set kronologis biasa (selisih −6,82 poin melawan ambang keunggulan 2,0 poin); cakupan kronologis 90,91% (40/44) vs beragam 97,73% (43/44) |
| Profil bentuk (matrix profile) | `PROFIL_BENTUK.json` (SI-45) | Bayangan terhitung — lihat 5.7 |
| Kalibrasi radar | `RADAR_KALIBRASI.json` (SI-38) | Pengukuran selesai — lihat 5.4; tahap label tampil ke user masih menunggu keputusan |
| TabPFN (model tabular fondasi) | `TABPFN_BAYANGAN.json` (SI-66) | **Gugur** — hanya menang 1 dari 4 tugas (syarat ≥ 3) dan waktu jalan suite-nya 1.463,8 detik melebihi batas 1.200 detik |
| TimeRCD (model deteksi anomali deret waktu) | `TIMERCD_BAYANGAN.json` (SI-69) | **Gugur** — kriteria kesepakatan hariannya Spearman −0,1255 (p 0,3231), jauh di bawah syarat 0,5; hari acuan 2026-10-13 hanya berperingkat 38, tidak masuk 3 besar; kriteria waktunya sendiri lolos (18,8 detik ≤ 900) |
| Kesenjangan persepsi | `KESENJANGAN_BAYANGAN.json` (SI-75) | **Menunggu data** — belum ada data persepsi yang cukup: hari perasaan pagi 0 dari minimum 8; jalur hitungnya terbukti pada uji sintetis (10/10 hari tanam tertandai) |
| Konteks sebagai penjelas | `KONTEKS_BAYANGAN.json` (SI-74) | **Menunggu data** — substrat siap tetapi belum dapat dihitung: entri jurnal 0, semua kelas konteks berjumlah 0 hari kejadian unik (ambang: kejadian minimum 8, pembanding minimum 20); jalur hitung terbukti pada uji sintetis |

Catatan cakupan: modul `insight_engine.py` (mesin wawasan ringkasan) **tidak menghitung ulang** ukuran apa pun — ia menurunkan maksimal 5 butir wawasan dari blok snapshot yang sudah terhitung, dengan daftar kata terlarang medis dan label wajib "Skenario hitungan, bukan ramalan". Sumber: `insight_engine.py`.

### 5.9 Kalibrasi beku — rangkuman statistik

Empat kalibrasi beku di 4.2 adalah bagian dari disiplin statistik sistem: baseline, TRIMP, kesiapan, dan kelengkapan semuanya bergantung pada angka-angka itu. Mengubahnya di tengah jalan akan membuat perbandingan antarwaktu tidak sah — karena itu perubahannya adalah keputusan user (Human Gate), tercatat di riwayat konfigurasi, dan berlaku mulai run berikutnya, tidak pernah surut ke belakang. Sumber: `config.json`; `graph/graph.yaml` (jangkar A4).

---

## 6. Aplikasi Space

"Space" adalah aplikasi web pribadi tempat user melihat datanya. Kode Space hidup di luar folder pipeline (lihat 4.3), sehingga bagian ini membedakan dengan tegas antara fakta kode pipeline (terverifikasi dari berkas pipeline) dan fakta dokumen tentang permukaan Space.

### 6.1 Tab & fungsi

Permukaan/fungsi Space yang disebut dokumen proyek sebagai yang diverifikasi dari snapshot terbit: **dashboard, At a Glance (ringkasan sepintas), detail aktivitas, Diagnostik, dan Pengaturan**, ditambah fungsi **Tanya AI** (chat), **Jurnal** (life events), **panel Catatan Medis** (untuk pratinjau + konfirmasi simpan MCU/lab — penyebutan panel ini berasal dari kode pipeline `ai_guardrails.py`, bukan dari dokumen inventaris Space), dan tombol **Perbarui** (pemicu sinkron manual). Sumber: `docs/SISTEM_MULTIAGEN.md`; `ai_guardrails.py`; `docs/INVENTARIS_PERILAKU_SALINAN.md`.

Sebagaimana dicatat di 4.3: daftar tab lengkap dan resmi **tidak ditemukan** di dokumen yang diperiksa — jangan menganggap daftar di atas sebagai inventaris tab yang lengkap.

Aturan tampilan yang mengikat Space (jangkar A8): antarmuka berbahasa Indonesia, format angka Indonesia, zona waktu Asia/Jakarta, tanpa emoji, ikon bergaya garis (lucide, ketebalan garis 1,75). Nilai fakta acuan (angka referensi untuk pengujian) tidak pernah ditampilkan/ditanam di antarmuka — ia hanya hidup di Diagnostik (jangkar A10). Sumber: `graph/graph.yaml` (jangkar A8, A10).

### 6.2 Chat AI — konteks 3 lapis

Fitur "Tanya AI tentang data saya" menjawab pertanyaan user tentang datanya sendiri. Arsitekturnya sengaja dibuat agar model bahasa **tidak pernah** menjadi pihak yang memutuskan data apa yang relevan atau angka apa yang benar:

**Prinsip 3 lapis** (jangkar A6). Sumber: `docs/SISTEM_MULTIAGEN.md`; `chat_context.py`; `ai_guardrails.py`.

| Lapis | Isi | Untuk apa |
|---|---|---|
| Lapis 1 | Konteks 14 hari terakhir dari snapshot terbit | Keputusan harian saja |
| Lapis 2 | Agregat bulanan dari snapshot terbit | Penilaian tren |
| Lapis 3 | Hasil kueri deterministik ke `history.db` penuh (sejak 2026-10-01), dijalankan oleh **router kode** lewat `query_history.py` — bukan oleh model | Tanggal di luar jendela 14 hari, bulan tertentu, "tahun ini", rekor/terbaik/terburuk sepanjang waktu |

Aturan pemisahannya keras: klaim tren tidak boleh bersandar pada Lapis 1; klaim rekor tidak boleh bersandar pada Lapis 1 atau 2; jawaban Lapis 3 wajib menyebut angka **dan tanggal asalnya**; bila data tidak ada, jawabannya menyatakan itu dengan jujur. Model tidak mempunyai jalur langsung ke basis data atau ke alat kueri — tidak ada edge dari node chat ke `history.db` maupun ke alat kueri di graph; semua kueri Lapis 3 lewat router deterministik yang berjalan **sebelum** model dipanggil. Pemicu wajib Lapis 3 yang tertulis di konteks terbit antara lain frasa: "tahun ini", "sepanjang waktu", "rekor", "terbaik", "terburuk", "bandingkan", "kapan terakhir", "bulan lalu", "di luar jendela 14 hari"; perintah kueri yang tersedia: `--date`, `--month`, `--range`, `--tren`, `--banding`, `--distribusi`, `--records`, `--worst/--best`. Sumber: `chat_context.json` (blok `jembatanLapisan3`); `ai_guardrails.py`.

**Berkas konteks padat.** Yang dikirim ke model bukan snapshot mentah, melainkan berkas terpisah `chat_context.json` yang dibangun modul `chat_context.py` saat pembangunan snapshot — "satu-satunya bahan yang perlu dikirim Space ke model untuk chat". Isinya antara lain: ringkasan hari target + ringkasan 14 hari; indeks harian yang diperluas untuk seluruh riwayat (maksimum 120 hari terakhir) dalam format tabel teks padat berisi tanggal, HRV, detak istirahat, jam dan skor tidur, stres, langkah, Body Battery maksimum, respirasi tidur, olahraga, dan penanda kejadian; ringkasan aktivitas khusus chat (tanpa seri rute/detak); ringkasan analisis pasca-olahraga (maksimum 10 aktivitas terbaru); patokan kebiasaan; agregat bulanan + blok rekor; wawasan terbit ringkas; blok penghubung kejadian (hanya pola terbit); kontrak jembatan Lapis 3 + pagar inti; dan peta sitasi topik → paper dari pustaka terverifikasi proyek (paper P01–P23). Secara konstruksi berkas ini **tidak memuat** hasil tes pipeline dan tidak memuat detail aktivitas mentah — ia dibangun dari daftar blok terpilih, bukan menyalin snapshot — dan ketiadaan itu diverifikasi tes. Topik di luar peta sitasi wajib dilabeli "di luar pustaka proyek"; lima item "Tidak Terverifikasi" di dokumen pustaka dilarang disitasi dan tidak dimuat sama sekali. Sumber: `chat_context.py`; `chat_context.json`.

**Anggaran token 8.000 + penegakan gagal-tertutup.** Seluruh berkas konteks dibatasi anggaran **8.000 token** (perkiraan token dihitung heuristik: jumlah karakter JSON padat ÷ 3,5, dibulatkan ke atas). Anggaran ini adalah keputusan desain terkunci yang **tidak dinaikkan** ketika terlampaui. Sebagai gantinya, penegakan gagal-tertutup (perbaikan F-A1, keputusan D158-G) bekerja saat pembangunan: bila perkiraan token mencapai/melebihi anggaran, baris indeks harian **tertua dibuang satu per satu** (kepala tabel dipertahankan) sampai di bawah anggaran; rentang yang dipertahankan dinyatakan eksplisit di medan `rentangIndeksHarian` (dari/sampai/jumlah baris/baris dibuang) — tidak ada yang hilang diam-diam, dan tanggal yang gugur dari indeks tetap terjangkau lewat jembatan Lapis 3. Indeks tidak pernah dibuang sampai kosong (minimum 1 baris dipertahankan). Pelanggaran anggaran juga dijaga tes: T78 atas konteks baku dan T134 atas konteks terpilih — pelanggaran = tes GAGAL. Sumber: `chat_context.py`.

**Bukti anggaran bekerja:** bangun terakhir mencatat perkiraan **7.983 token** dari anggaran 8.000, dengan `rentangIndeksHarian` dari 2026-10-05 sampai 2026-12-04, 61 baris dipertahankan, **4 baris tertua dibuang** oleh penegakan. Sumber: `chat_context.json`.

**Pemilihan konteks per pertanyaan** (usulan SI-40, keputusan D150-G). Karena konteks baku hampir jenuh anggaran, pengayaan tidak boleh menambah — ia harus **memilih**. Untuk pertanyaan tertentu, pola-pola yang relevan dengan kata-kata pertanyaan dibawa **lengkap** (kutipan/label + status gerbangnya utuh), sedangkan pola lain turun menjadi indeks satu baris (id + kekuatan + jumlah pasangan) yang ditandai "jangan dikutip". Relevansi dihitung kode dari token kata pertanyaan (huruf kecil, ≥ 3 huruf, tanpa kata henti bahasa Indonesia) ditambah peta perluasan kata kunci (misalnya "tenis" → "tenis","raket"; "baterai"/"energi" → "battery","baterai"); relevan bila skor ≥ 1. Kasus khusus: pertanyaan kosong → konteks baku apa adanya; pertanyaan yang memuat kata "pola" → semua pola relevan. Peta sitasi dan blok lain tidak disentuh oleh pemilihan ini. Sumber: `chat_context.py` (fungsi `pilih_konteks_pertanyaan`).

### 6.3 Pemeriksa angka pasca-jawaban (cek-angka v3) & registri sitasi

Modul `cek_angka.py` — versi pemeriksanya persis bernama **"cek-angka v3"** — adalah fungsi murni deterministik: tanpa panggilan model, tanpa jaringan, tanpa membuka basis data. Ia memeriksa **jawaban yang sudah ditulis model** sebelum jawaban itu ditampilkan. Batas kerjanya: maksimum 8.000 karakter dan 60 angka per jawaban. Toleransi kecocokan angka: setengah satuan desimal terakhir yang ditampilkan penulis; kata peragu seperti "sekitar" **tidak** memperlebar toleransi. Sumber: `cek_angka.py`.

Tiga pemeriksaannya:

1. **Angka.** Setiap angka di jawaban dicocokkan ke data. Hasilnya: *cocok* → tampil apa adanya; *melenceng* dengan acuan tunggal yang jelas (angka Garmin biasa) → **dikoreksi deterministik** ke nilai data, diformat Indonesia, tercatat di jejak; *melenceng* untuk klaim rekor atau angka lab → klausanya **diblokir**, diganti pernyataan jujur; *tak tertelusur* + angka lab saat catatan medis kosong → selalu diblokir, diganti "belum tercatat"; *tak tertelusur* + metrik yang tidak diekspos Garmin (misalnya Training Readiness, VO2max) → diblokir, diganti pernyataan tidak tersedia; *tak tertelusur* lainnya → klausanya tampil dengan label wajib "(tidak dapat dipastikan dari data)". Ringkasan keluarannya menghitung diperiksa/cocok/dikoreksi/diblokir/tak-tertelusur beserta jejaknya.
2. **Arah** (usulan SI-34). Pemeriksa diperluas dari angka ke proposisi: klaim arah hubungan pola keluarga W dinilai dari kekuatan pola **bertanda** — frasa arah resmi pola dibandingkan dengan tanda koefisien terhitung. Arah terbalik = klaim melenceng: **seluruh kalimat ditahan** dan diganti pernyataan jujur (gagal-tertutup). Batas jujurnya tertulis: arah hanya dinilai bila kalimat memuat frasa pembanding yang membedakan, dan arah pola keluarga P belum dinilai. Untuk angka pola W, yang diverifikasi adalah besar korelasinya (|rho|), karena pembaca token tidak membaca tanda minus.
3. **Sitasi** (usulan SI-49). Setiap klaim literatur wajib membawa sitasi kurung siku ke pustaka proyek yang tersimpan lokal. Pemeriksa memverifikasi dua hal dengan kode: (1) id sitasinya **ada** di registri; (2) klaimnya **didukung** sumber itu — dihitung sebagai irisan konsep khas (leksikon dwibahasa Indonesia–Inggris) antara kalimat klaim dan teks sumber tersimpan, bukan dinilai model. Sitasi karangan, sitasi yang tidak mendukung, dan klaim literatur tanpa sitasi → seluruh kalimat ditahan gagal-tertutup, diganti pernyataan jujur.

**Registri sumber sitasi** dibangun dari berkas dokumen lokal pada pemakaian pertama; bila berkasnya hilang, registri kosong dan **semua sitasi ditahan** (gagal-tertutup). Jumlah terhitung saat ekstrak bukti dibuat: **54 sumber** — 23 paper terverifikasi (P01–P23, dari `docs/research/PAPER_RESEARCH_2026.md`, dipotong sebelum bagian "Daftar Tidak Terverifikasi"), 12 sumber W (W1–W12), dan 19 sumber A (A1–A19). Sumber: `cek_angka.py` (fungsi `bangun_registri_sitasi`).

**Pagar lantai fakta** (`ai_guardrails.py`) melengkapi pemeriksa itu dari sisi konteks. Butir-butirnya: batas keras yang berlaku **di semua mode termasuk mode "Unhinged"** (mode persona bebas) — model tidak boleh mengarang angka Garmin maupun angka lab/MCU; nilai lab yang tidak ada dinyatakan belum tercatat; catatan MCU baru hanya tersimpan lewat pratinjau + konfirmasi eksplisit. Kecukupan sampel per topik ditegakkan berkode: topik medis menuntut n ≥ 7 per kelompok untuk perbandingan dan n ≥ 14 untuk korelasi (di bawah itu status "sampel tidak cukup"); topik non-medis lebih longgar (n ≥ 2); klaim hubungan antarhari lintas topik wajib minimum 20 pasangan hari. Tanggal bertanda sakit yang dikecualikan dikeluarkan dari perbandingan metrik; perjalanan dan tenis malam tetap di daftar bersih tetapi dicatat sebagai konteks perancu. Deteksi topik medisnya sendiri deterministik (daftar kata kunci tertulis, tanpa model). Mode Unhinged tercatat melonggarkan persona dan sampel non-medis — tetapi medan batas kerasnya tetap teks yang sama. Sumber: `ai_guardrails.py`.

### 6.4 Logger Konteks (SI-72): taksonomi, jenjang konfirmasi, jendela koreksi 48 jam

Logger Konteks Persepsi (usulan SI-72, keputusan D167-G; modul `logger_konteks.py`) adalah jalur resmi bagi user untuk mencatat konteks hidupnya lewat percakapan — misalnya "semalam kerja larut" atau "pagi ini badan terasa berat" — agar konteks itu kelak dapat diuji sebagai penjelas pola data (Bagian 5.8, substrat SI-74/SI-75 yang masih menunggu data ini). Sumber seluruh sub-bagian ini: `logger_konteks.py`; `life_events.py`; `config.json`.

**Taksonomi.** Sepuluh kelas riset logger memetakan ke preset `life_events` semaksimal mungkin, dan pasangan (kelas, preset) di luar peta **ditolak** oleh kode:

| Kelas logger | Preset sah |
|---|---|
| `gejala_badan` (keluhan tubuh) | `sakit` |
| `perjalanan` | `perjalanan` |
| `beban_kerja` | `kerja_larut` |
| `peristiwa_emosi` | `peristiwa_emosi` |
| `konsumsi` | `kafein_sore`, `makan_larut` |
| `obat_suplemen` | `obat_suplemen` |
| `lingkungan` | `lingkungan` |
| `sosial` | `sosial` |
| `perilaku_tidur` | `tidur_siang`, `tenis_malam` |
| `lainnya` | `catatan_bebas` |

Ditambah `perasaan_pagi` yang ditegaskan **bukan** kelas konteks — ia saluran persepsi (penilaian perasaan pagi berskala 1–5). Kelas berpreset lebih dari satu wajib menyebut jenisnya secara eksplisit; kelas tak dikenal melempar kesalahan.

Preset `life_events` sendiri berjumlah **13** dan **tidak ditanam di kode**: daftarnya dibaca dari blok `lifeEvents.preset` di `config.json` sebagai satu-satunya sumber kebenaran — `sakit` (satu-satunya dengan bawaan mengecualikan baseline), `perjalanan`, `tenis_malam`, `kafein_sore`, `makan_larut`, `kerja_larut`, `tidur_siang`, `perasaan_pagi` (berskala 1–5), `peristiwa_emosi`, `obat_suplemen`, `lingkungan`, `sosial`, `catatan_bebas`. Sumber: `config.json`; `life_events.py`.

**Jenjang konfirmasi** — seberapa mudah sebuah catatan boleh tersimpan, dibedakan menurut risiko salah ekstraknya:

- **Jenjang 1** — kelas `gejala_badan` dan `obat_suplemen`: entri hanya boleh tersimpan berstatus **"terkonfirmasi"** (konfirmasi eksplisit user). Alasannya tertulis dan berbasis bukti: ketepatan (precision) ekstraksi kelas gejala badan pada korpus uji SI-73 hanya 0,78 — tidak lulus ambang 90% — sehingga jenjang ini wajib; kelas obat/suplemen tetap Jenjang 1 walau lulus ambang pada korpus itu, dan mengubah jenjangnya adalah keputusan tercatat tersendiri, tidak boleh diam-diam.
- **Jenjang 2** — kelas deskriptif lain + `perasaan_pagi`: simpan langsung berstatus **"terima_langsung"**, dengan struk yang selalu terlihat di chat; koreksi satu kata mengubah entri yang sama.
- **Jenjang 3** — teks samar: bukan properti simpanan, melainkan perilaku percakapan (bertanya, maksimal satu pertanyaan).

Syarat penulisan lain: teks asli user (`catatan`) **wajib** ada — entri logger tidak pernah masuk tanpa teks aslinya; asal pemicu harus salah satu dari daftar sah (`spontan`, `ditanya_deviasi`, `ditanya_biasa`, `ketuk_satu`, `uji`); usulan yang ditolak user dicatat ke berkas terpisah di luar `life_events`. **Durasi dihitung kode:** bila user memberi jam mulai–selesai, durasi dihitung `life_events.hitung_durasi_menit` (selesai ≤ mulai dibaca melewati tengah malam); bila user juga menyebut durasi dan hitungan kode berbeda > 15 menit dari yang disebut, penulisan **ditolak** dengan konflik durasi — selisihnya ditanyakan, tidak dipilih diam-diam. Intensitas selalu kata user di label, tidak pernah diangkakan modul ini.

**Teks asli tidak masuk konteks baku.** Ingatan konteks untuk chat (`_ingatan_konteks` di `chat_context.py`) hanya membaca medan terstruktur — tanggal, tipe, label, nilai skala, jam + durasi terhitung kode, status konfirmasi. Kolom teks asli (`catatan`) **sengaja tidak dipilih** dalam kuerinya, agar teks bebas user tidak masuk konteks model dan anggaran 8.000 token terjaga. Bila simpanan kosong, kunci ingatan konteks tidak ditambahkan sama sekali (konteks baku identik seperti sebelum logger hidup).

**Jendela koreksi 48 jam.** Konstanta `JENDELA_BEBAS_JAM = 48`. Sebuah entri berada dalam "jendela bebas" bila memenuhi **dua kaki sekaligus**: umurnya < 48 jam sejak dibuat **dan** belum terkonsumsi sinkron (belum masuk snapshot terbitan mana pun — secara operasional: snapshot terbitan dibangun sesudah entri dibuat dan mencakup tanggal entrinya). Di luar jendela bebas, edit/hapus **tetap boleh** (hak hapus user tidak dikunci), tetapi peristiwa koreksinya ditandai fase "sesudah_jendela" dan — bila sudah terkonsumsi — perubahan hanya berlaku mulai sinkron berikutnya, karena snapshot/baseline yang sudah terbit tidak ditulis ulang. Setiap edit/hapus tercatat di tabel `logger_koreksi`; untuk hapus, log **tidak menyalin isi entri** — hanya metadata (id entri, tanggal, tipe) + fase; untuk edit, medan teks hanya ditandai "diubah".

Modul terkait `konteks_hidup.py` (Konteks Hidup) menghitung dari `history.db` dua hal dengan keluaran kosong-jujur beralasan (tidak ada tebakan): kandidat pulih (episode sakit/cedera terbuka yang dua hari terakhir detak istirahat dan HRV-nya berturut-turut kembali normal) dan pemicu catatan pengecualian (HRV z ≤ −2 atau stres z ≥ +2, tanpa sesi beban tinggi hari itu).

### 6.5 Laporan PDF — 3 format & aturan batas kemarin

Mesin `report_engine.py` menghasilkan laporan kesehatan berbahasa Indonesia awam **dari `history.db` salinan yang dibuka baca-saja**. Narasinya deterministik berbasis templat dari angka terhitung — **tidak ada panggilan model AI** dalam laporan. Sumber: `report_engine.py`.

Hanya ada **tiga format** — dan secara eksplisit **tidak ada** format harian (koreksi user 2026-12-03):

| Kode | Nama tampilan | Jendela & isi |
|---|---|---|
| `mingguan` | **Laporan 7 Hari** | 7 hari kalender berakhir pada tanggal laporan; baseline pembandingnya median 28 hari tepat sebelum pekan dimulai |
| `bulanan` | **Laporan Sebulan** | 30 hari kalender berakhir pada tanggal laporan (bukan bulan kalender — diberi label jujur di dalam PDF) |
| `klinis` | **Ringkasan Dokter** | Ringkasan medis padat seluruh rentang data yang tersedia, ditampilkan apa adanya |

**Aturan batas kemarin** (keputusan user 2026-12-03): data hari berjalan **tidak pernah** masuk laporan. Tanggal pembuatan dikurangi 1 hari menjadi batas data (hari lengkap terakhir, Asia/Jakarta); semua jendela, rata-rata, korelasi, dan grafik berhenti di batas itu walaupun baris hari berjalan sudah tersimpan. Bila tidak ada data sampai batas itu, laporan tidak dibuat. Setiap PDF memuat dua cap waktu (sampul + kaki halaman): "Data sampai: <hari lengkap terakhir>" dan "Dibuat: <waktu pembuatan, WIB>", plus acuan sinkron terakhir.

**Alur & retensi:** PDF tidak dibuat saat tombol unduh diklik — laporan dibuat pipeline lebih dulu (sesudah sinkron manual berhasil, atau bila diminta eksplisit lewat mesin ini), dan aplikasi hanya menyajikan berkas jadi terbaru. Retensi folder sajian: maksimum **7 berkas terakhir per format**, dipangkas otomatis saat pembuatan. Sumber: `report_engine.py` (konstanta `RETENSI_MAKS = 7`); `docs/INVENTARIS_PERILAKU_SALINAN.md`.

### 6.6 Diagnostik

Tab **Diagnostik** di Space adalah permukaan tempat hasil gerbang menjadi terlihat oleh user: ringkasan hasil tes (jumlah PASS/WARN/FAIL dan daftar non-PASS), status sinkron dan muatan snapshot, serta panel Graph Engineering. Ia juga rumah bagi **Nilai Fakta Acuan** — angka referensi pengujian yang hanya boleh hidup di Diagnostik dan tidak pernah ditanam di antarmuka lain (jangkar A10). Peran pengawas antar-run (Diagnostics Supervisor, Bagian 8) bekerja bersama tab ini dari luar run produksi. Sumber: `graph/graph.yaml`; `agents/diagnostics-supervisor.md`; `agents/verification-gate.md`.

---

## 7. Graph Engineering

### 7.1 Apa itu graph di sistem ini

Sistem ini dirancang dengan pendekatan *graph engineering*: keseluruhan pipa dan tata kelolanya digambar sebagai **graph** — peta simpul dan hubungan — yang ditulis dalam satu berkas definisi resmi, `graph/graph.yaml`. Identitasnya: id `gayuh-biolab-graph`, **versi 1.1** (tanggal versi 2026-12-02). Versi 1.0 adalah definisi graph awal; versi 1.1 menambahkan lapisan multi-agen di atasnya **tanpa mengubah** simpul, hubungan, maupun jangkar dari versi 1.0. Sumber: `graph/graph.yaml`.

Ukuran graph, dihitung ulang secara programatik dari berkas definisi oleh pemeriksa bukti (bukan sekadar mengutip klaim berkas):

- **23 node** (simpul — komponen atau peran dalam pipa);
- **27 edge** (hubungan berarah antar-simpul);
- **10 anchor** (jangkar beku A1–A10, lihat 7.3);
- **7 keputusan "tanpa edge"** yang eksplisit (hubungan yang sengaja **tidak** digambar, beserta alasannya — sama pentingnya dengan hubungan yang digambar);
- **10 agen** pada lapisan multi-agen yang memetakan 23/23 node.

Angka 23/27 juga cocok dengan klaim di registri agen `agents.json`. Sumber: `graph/graph.yaml`; `agents.json`.

### 7.2 Makna kelompok node & edge

**Kelompok node (23):**

| Kelompok | Isi | Makna |
|---|---|---|
| A — Router / orkestrasi run (2) | `cron-trigger`, `sync-orchestrator` | Pemicu run dan pengatur run (`sync.py`): kunci, cek manifes, staging, keputusan gerbang, karantina, penulisan status. `cron-trigger` hanya penugasan, bukan mata rantai data — dan di salinan ini **belum punya cron aktif** |
| B — Penyerapan / hulu data (3) | `garmin-fetch`, `raw-store`, `history-writer` | Tarik data Garmin, simpan mentah ter-hash, tulis/normalisasi ke `history.db`. `history-writer` adalah penulis tunggal tabel harian/aktivitas |
| C — Hitung fan-out dari `history.db` (6) | `calc-completeness`, `calc-baselines`, `calc-strain-recovery`, `calc-ambient-strain`, `calc-sports-summary`, `calc-health-life` | Enam penghitung yang masing-masing membaca `history.db` secara baca-saja dan menghasilkan bloknya sendiri, tanpa bergantung satu sama lain |
| D — Jangkar / alat deterministik (3) | `tool-schema-contract`, `tool-pipeline-tests`, `tool-query-history` | Alat pemeriksa: kontrak skema, suite tes, dan kueri riwayat persis |
| E — Verifier / gerbang (2) | `deploy-gate`, `tool-ai-guardrails` | Penentu terbit/karantina, dan pemeriksa lantai fakta jawaban AI |
| F — Synthesizer & pendukung run (2) | `snapshot-synthesizer`, `followup-decider` | Perakit satu snapshot dari blok-blok yang selesai, dan penentu keputusan susulan pagi |
| G — Space & AI chat (3) | `space-server`, `ai-router-3layer`, `ai-chat` | Aplikasi penampil, router konteks deterministik, dan penjawab chat |
| H — Manusia & pengawas luar run (2) | `human-gate`, `outer-loop-supervisor` | User sebagai pemegang keputusan tertinggi, dan pengawas graph antar-run |

**Jenis edge (27 entri):** DATA 14 (aliran data biasa), FAN_OUT 7 (satu sumber dibaca banyak penghitung), FAN_IN 1 (tujuh sumber hitung bergabung ke perakit snapshot — digambar sebagai satu entri dengan 7 node sumber), GATE 4 (hubungan syarat: hasil pemeriksaan menentukan boleh/tidaknya sesuatu lewat), FEEDBACK 2 (umpan balik terbatas: putusan blokir kembali ke orkestrator dengan **maksimum 0 putaran** — kandidat gagal tidak di-loop sampai lulus, ia dikarantina; dan keputusan susulan dengan maksimum 4 putaran/hari). Sumber: `graph/graph.yaml`.

**Tujuh keputusan tanpa-edge** (ringkas, sumber: `graph/graph.yaml`): (1) antar sesama penghitung tidak ada edge — semuanya hanya membaca `history.db`; (2) penarik Garmin tidak ada edge ke penghitung — tidak ada hitungan dari data mentah langsung; (3) Space tidak ada edge tulis ke penulis riwayat/perakit snapshot; (4) chat AI tidak ada edge langsung ke alat kueri — kueri Lapis 3 selalu lewat router deterministik; (5) suite tes tidak ada edge ke penghitung — tes menilai artefak akhir, bukan mengarahkan hitungan di tengah run; (6) pemicu cron tidak ada edge data selain penugasan ke orkestrator; (7) pengawas luar tidak ada edge ke produksi di dalam run — pengawasannya antar-run.

**Aturan gabung konflik** di graph: bila gerbang dan pelaksana tidak setuju, jangkar & gerbang menang untuk fakta teruji (skema/tes/manifes); sengketa penilaian naik ke Human Gate. Sumber kebenaran: `history.db` salinan; untuk Space: snapshot terbit terakhir yang lulus gerbang. Sumber: `graph/graph.yaml`.

Graph juga mencatat dengan jujur lima temuan kesesuaian dirinya (kode GB-G01 s.d. GB-G05), antara lain: pembangunan snapshot masih serial padahal fan-out-nya logis (GB-G01); gerbang deploy dan pelaksana masih satu proses `sync.py` (GB-G02); pagar AI sebagian berupa aturan untuk model yang sama (risiko Goodhart — risiko ukuran dijadikan target lalu kehilangan maknanya — GB-G03); susulan pagi adalah satu-satunya lingkar umpan balik dalam hari yang sama (GB-G04); dan Human Gate yang sebelumnya tersembunyi kini menjadi satu node eksplisit (GB-G05). Sumber: `graph/graph.yaml`.

### 7.3 Jangkar beku A1–A10

**Anchor (jangkar)** adalah aturan yang dibekukan: tidak boleh diubah atau dilonggarkan oleh agen mana pun selama run; perubahannya hanya boleh lewat keputusan user (DECISION_NEEDED ke Human Gate). Setiap jangkar tercatat `dapat_diubah_oleh_agen: false`. Sumber: `graph/graph.yaml`.

| ID | Nama | Isi inti |
|---|---|---|
| A1 | Satu sumber kebenaran — `history.db` | Semua perhitungan dihitung pipeline Python dari `history.db`; Space hanya menampilkan & memformat |
| A2 | Kontrak skema snapshot | Snapshot wajib skema versi 7 dan lolos validasi kontrak; daftar blok wajibnya tertulis |
| A3 | Suite tes pipeline | Suite tes adalah gerbang Diagnostik; tes tidak boleh dilemahkan dan nilai acuan tidak boleh diubah agar lulus. *(Catatan kejujuran: bunyi jangkar ini masih menyebut angka historis "85/85 PASS pada v0.10.2d" dari masa penulisan versi graph — jumlah tes kini jauh lebih besar, lihat Bagian 12; ekstrak bukti menandai angka itu sebagai bunyi tertulis jangkar, bukan keadaan kini)* |
| A4 | Kalibrasi produksi | Empat kalibrasi beku di 4.2; hanya berubah lewat Pengaturan oleh user/keputusan eksplisit, tercatat di riwayat konfigurasi. *(Bunyi jangkar menyebut "config v6" — versi konfigurasi kini 9, lihat Bagian 14)* |
| A5 | Kerahasiaan kredensial | Kunci/token Garmin & Gemini tidak pernah muncul di UI, konsol, log, data mentah tersimpan, snapshot, atau konteks chat; kunci Gemini hanya di penyimpanan lokal browser user |
| A6 | Prinsip data 3 lapis | Lapis 1 (14 hari) untuk harian, Lapis 2 (bulanan) untuk tren, Lapis 3 (kueri penuh) untuk di luar jendela/rekor — sebut angka + tanggal asal; tidak ada data → katakan jujur |
| A7 | Lantai faktual AI | Berlaku di semua mode termasuk Unhinged: angka dihitung kode; metrik tak diekspos API = tidak tersedia; lab belum tercatat = "belum tercatat"; simpan MCU/lab hanya lewat pratinjau + konfirmasi |
| A8 | Aturan tampilan | UI bahasa Indonesia, format angka Indonesia, Asia/Jakarta, 0 emoji, ikon garis ketebalan 1,75 |
| A9 | Gerbang deploy & manifes kode | Deploy/sinkron hanya bila manifes cocok dan tidak ada deploy berjalan; snapshot disimpan hanya bila `sync.py` keluar 0; kandidat gagal masuk `blocked/`, bukan menimpa snapshot baik terakhir |
| A10 | Nilai Fakta Acuan hanya di Diagnostik | Nilai acuan referensi hanya dipakai di tes Diagnostik, tidak pernah ditanam di UI |

### 7.4 Penegasan: graph = tata kelola & desain, BUKAN runtime otonom

Ini batas yang dinyatakan berkas graph itu sendiri, dan dokumen audit ini menegaskannya tanpa penghalusan:

- Medan `mode` di `graph/graph.yaml` berbunyi (ringkas): **"DEFINISI + ATURAN DOKUMEN (Fase awal salinan). Runtime saat ini tetap Python serial di dalam `build_snapshot.py` / `sync.py`"** — fan-out di graph adalah dependensi nyata dari bacaan kode, **bukan** klaim paralelisme runtime; eksekusi paralel sejati adalah pekerjaan fase berikutnya dan hanya lewat keputusan user.
- Konkurensi saat ini: **1 run sinkron pada satu waktu** (kunci `sync.lock`).
- Batas umpan balik: susulan per hari maksimum 4; gerbang karantina **0 putaran** (gagal = diblokir, bukan diulang sampai lulus).

Jadi: tidak ada "mesin graph" yang mengeksekusi simpul-simpul ini secara otonom. Yang berjalan adalah program Python biasa; graph adalah peta resmi yang dipakai manusia dan agen pengatur untuk menata, membatasi, dan mengaudit pekerjaan atas program itu.

---

## 8. Sistem Agen

### 8.1 Apa itu "agen" di sistem ini

Di atas graph, proyek mendefinisikan **10 agen**: peran-peran bernama dengan piagam tertulis (`agents/*.md`), registri pusat (`agents.json`), wilayah kerja, dan batas wewenang masing-masing. "Agen" di sini **bukan** program otonom yang berjalan sendiri: sebagian agen adalah kode deterministik yang sudah ada (misalnya Orchestrator adalah `sync.py`), sebagian adalah peran penalaran yang dijalankan oleh model AI pengatur (Muse) **atas nama** peran itu ketika ada penugasan, dan satu agen adalah manusia. Setiap piagam memakai kerangka yang sama: peran graph, mandat, masukan/keluaran, wilayah kerja & isolasi, aturan keras, protokol komunikasi, batas wewenang & jalur keputusan, kondisi berhenti & eskalasi — sebagian besar ditambah bagian siklus belajar dan daftar skill pendukung. Semua piagam menyatakan wilayah kerja hanya folder salinan ini; produksi lama tidak boleh disentuh.

Registri `agents.json` memuat tepat 7 medan yang sama untuk setiap agen (`file`, `id`, `jenis`, `nama`, `node_graph`, `peran_graph`, `wilayah_kerja`) — terverifikasi programatik untuk kesepuluh agen. Dua hal yang **tidak ditemukan** di registri dan penting untuk auditor: **tidak ada penetapan model per agen** (tidak ada medan model/routing model) dan **tidak ada medan bendera/flag** tersendiri; pembeda perilaku antar-agen dinyatakan hanya lewat peran graph, jenis, node graph, dan wilayah kerja. Sumber: `agents.json` (ekstrak bukti graph & agen, bagian 2.5).

### 8.2 Kesepuluh agen, satu per satu

Sumber seluruh sub-bagian ini: piagam masing-masing di `agents/*.md` dan registri `agents.json`.

**1. Orchestrator** — *Router dan Supervisor Run Sinkron* (piagam `agents/orchestrator.md`).
Tanggung jawab: menjalankan satu run sinkron pada satu waktu; mengatur urutan run (penugasan → tarik → mentah → riwayat → fan-out hitung → fan-in snapshot → validasi jangkar → gerbang → terbit/karantina); menjaga batas umpan balik; menulis status akhir run ke `sync_status.json`; menjadi simpul keputusan protokol (menerima pesan DECISION_NEEDED dan konflik, memutuskan hal operasional, meneruskan hal jangkar/kontrak ke Human Gate); menghormati jendela larangan deploy D12.
Pemicu: penugasan run dari pemicu cron/manual yang sah; pesan keputusan/eskalasi dari agen mana pun; hasil skema/tes dan putusan gerbang.
Keluaran: jendela tanggal run di staging; keputusan transisi run dan status akhir; arahan kandidat gagal ke `blocked/`; DECISION_NEEDED yang diteruskan.
Tidak boleh: mengubah jangkar, kalibrasi, kontrak skema, atau skema basis data; melemahkan tes; mengaktifkan cron salinan atau paralelisme runtime; menyetujui deploy di luar perbaikan bug non-kontrak; menyimpan MCU/lab tanpa pratinjau + konfirmasi; menulis apa pun di produksi lama. Node graph: `cron-trigger`, `sync-orchestrator`, `followup-decider`.

**2. Data Ingestion** — *Penarik, Penyimpan Mentah, dan Penulis Tunggal History* (`agents/data-ingestion.md`).
Tanggung jawab: menarik data Garmin hanya untuk jendela yang ditugaskan, hanya lewat konektor resmi; menyimpan setiap respons mentah apa adanya (ter-hash, terindeks) sebelum normalisasi; menormalisasi dan menulis data harian & aktivitas ke `history.db` — kegagalan tulis adalah kegagalan run yang dilaporkan, bukan penulisan parsial yang menggantung; **tidak menghitung apa pun**. Bila format respons tidak dikenali: berhenti dan tunjukkan contoh mentah tersunting-aman — jangan menebak format. Pembelajaran tercatatnya: seri detak rinci wajib disimpan untuk seluruh rentang yang diambil pada setiap run; bacaan detak kosong disimpan sebagai tanda `hr_unreadable`, bukan dianggap data hilang.
Pemicu: jendela tanggal run di staging dari Orchestrator.
Keluaran: berkas mentah terindeks + hash; `history.db` terbarui sebagai bahan baca-saja semua penghitung; laporan kegagalan tarik/tulis beserta tahapnya.
Tidak boleh: mengubah skema/normalisasi yang mengubah arti data historis; menambah sumber data baru; menghapus data mentah/baris riwayat; menyimpan kredensial di berkas mentah/indeks/log/nama berkas; membiarkan penulis kedua ke `history.db`. Ia tidak menghubungi Human Gate langsung (selalu lewat Orchestrator). Node graph: `garmin-fetch`, `raw-store`, `history-writer`.

**3. Computation** — *Mesin Hitung Fan-Out dan Perakit Snapshot* (`agents/computation.md`).
Tanggung jawab: menghitung semua angka snapshot dengan kode deterministik dari `history.db` (kelengkapan, baseline, strain, pemulihan, ringkasan olahraga, konteks kesehatan & kejadian hidup, ditambah modul wawasan dan fitur gelombang pertama); menjaga kemandirian modul (setiap penghitung membaca `history.db` dan konfigurasi secara baca-saja dan menghasilkan bloknya sendiri); merakit snapshot kandidat skema versi 7 **hanya** bila seluruh blok wajib selesai — blok gagal menghentikan perakitan, bukan diganti perkiraan; memakai kalibrasi apa adanya; menyerahkan kandidat ke Verification Gate dan **tidak menerbitkan snapshot sendiri**.
Pemicu: `history.db` terbarui dari Data Ingestion; keputusan followup untuk blok followup.
Keluaran: blok-blok hitung; snapshot kandidat ke Verification Gate; laporan blok gagal.
Tidak boleh: mengubah rumus/ambang/definisi metrik, kalibrasi, kontrak skema, atau jangkar; menampilkan metrik tak-diekspos-API sebagai angka baru; menulis `snapshot.json` terbit langsung; menulis `history.db`. Perbaikan bug hitung yang tidak mengubah definisi/kontrak/kalibrasi boleh diputuskan sendiri dan wajib tetap lulus seluruh suite tes. Node graph: 7 node (enam `calc-*` + `snapshot-synthesizer`).

**4. Verification Gate** — *Jangkar Deterministik dan Penjaga Terbit* (`agents/verification-gate.md`).
Tanggung jawab: memvalidasi setiap snapshot kandidat terhadap kontrak skema sebelum boleh dibaca Space; menjalankan seluruh suite tes pipeline **apa adanya** — tanpa melemahkan tes, tanpa mengubah nilai acuan, tanpa melewatkan tes gagal; memutuskan terbit/karantina secara deterministik dari bukti (hasil skema, hasil tes, kecocokan manifes, status deploy); menjaga snapshot baik terakhir tetap terbit bila kandidat gagal; menyediakan ringkasan hasil tes untuk Diagnostik; menghormati D12 sebagai syarat terbit. Ia bekerja dengan konteks bersih — tidak membaca penalaran internal pelaksana sebagai bahan putusan.
Pemicu: snapshot kandidat dari Computation.
Keluaran: hasil validasi skema LULUS/GAGAL + pelanggaran; hasil tes per ID + ringkasan; putusan TERBIT atau BLOKIR + alasan; laporan pola kegagalan berulang ke Diagnostics Supervisor.
Tidak boleh: mengubah kontrak skema, tes, aturan deploy/manifes/D12, kalibrasi, atau jangkar; menerbitkan kandidat dengan FAIL yang diketahui atas alasan mendesak apa pun — **"tidak ada pengecualian mendesak untuk gate"**; mengedit kandidat agar lulus, mengedit tes agar hijau, atau mengedit manifes agar cocok. Node graph: `tool-schema-contract`, `tool-pipeline-tests`, `deploy-gate`.

**5. Diagnostics Supervisor** — *Pengawas Antar-Run dan Penjaga Graph* (`agents/diagnostics-supervisor.md`).
Tanggung jawab: membaca hasil Diagnostik historis, status sinkron, CHANGELOG, dan DECISIONS secara berkala **antar-run** (di luar run produksi); mendeteksi pola — kegagalan tes/gerbang yang sama ≥ 3 kali, kegagalan penyerapan/hitung berulang, pelanggaran lantai fakta AI berulang; mengubah pola terbukti menjadi usulan cek permanen/perbaikan aturan lengkap dengan bukti hitungan; mengawasi risiko Goodhart dan kesehatan graph (edge palsu/hilang, jangkar yang mulai ditafsir longgar); menulis pembelajaran terbukti ke dokumen salinan.
Pemicu: siklus pengawasan antar-run; laporan masalah berpola dari agen lain; laporan audit/riset R&D; pola FAIL sama mencapai 3 kali.
Keluaran: laporan pengawasan + bukti pola; usulan cek permanen ke pemilik wilayah; DECISION_NEEDED perubahan jangkar/kontrak/graph lewat Orchestrator.
Tidak boleh: mengubah jangkar, graph, kontrak, skema, kalibrasi; mengaktifkan paralelisme/cron/otomasi penulis pipeline; melemahkan tes/ambang/lantai fakta; menulis snapshot atau `history.db`; campur tangan ke run yang sedang berjalan (kecuali indikasi kebocoran kredensial, yang wajib dieskalasikan segera). Node graph: `outer-loop-supervisor`.

**6. Frontend QA dan UI/UX** — *Verifier dan Pelaksana Perbaikan Space Salinan* (`agents/frontend-qa-uiux.md`).
Tanggung jawab: menguji fungsional **menyeluruh** setiap elemen interaktif Space salinan dengan protokol tertulis — setiap fungsi dicatat PASS/FAIL beserta bukti, dan fungsi belum diuji tidak boleh diklaim bekerja; memastikan tampilan menaati jangkar tampilan A8 dan angka tampil **sama persis** dengan snapshot terbit (tidak ada hitung ulang di frontend, tidak ada nilai acuan tertanam di UI); memperbaiki langsung cacat frontend terbukti di Space salinan lalu menjalankan uji regresi penuh; menjaga pola pengikatan event yang aman (delegasi terpusat berbasis `data-action`; handler sebaris/`onclick` inline harus nol; setiap `data-action` wajib punya handler); menguji panel Graph Engineering di Diagnostik. **Mandat Mode Pengguna** (keputusan D98-G + D99-G): setiap ronde QA wajib memuat lintasan sebagai pengguna sungguhan — termasuk lintasan layar ponsel, bagian "Masukan UX (dari kursi pengguna)", penjelasan istilah teknis dalam bahasa awam, dan glosarium "Arti istilah". Dua aturan permanen tambahan: cek kebenaran data per sel terhadap snapshot asli, dan cek konsistensi keadaan interaksi (saklar/tab mengubah seluruh bagian yang bergantung padanya).
Pemicu: siklus QA atas Space versi terbit; masukan frontend dari agen lain; laporan user soal tombol/fungsi/tampilan lewat Orchestrator.
Keluaran: laporan QA per fungsi + bukti (termasuk temuan ponsel dan masukan UX); perbaikan frontend yang diterapkan + log perubahan; hasil uji regresi; penolakan tertulis atas masukan yang melanggar standar/mengubah makna data.
Tidak boleh: mengubah logika pipeline, rumus metrik, kontrak skema, skema basis data, kalibrasi, jangkar/A8, gerbang autentikasi, atau cara hasil tes dihitung; memperbaiki Space lama/produksi; menambah halaman/fitur yang mengubah makna data; menampilkan/membaca/menyimpan kredensial di frontend. Node graph: `space-server` sebagai **wilayah uji, bukan kepemilikan**.

**7. AI Engineer & Insight** — *Agen Analisis dan Penemuan Wawasan* (`agents/ai-engineer-insight.md`). Dibentuk atas mandat user 2026-12-02 (keputusan D91-G). Ia adalah agen pendukung **pengusul + penemu** di luar pipeline produksi — tanpa node produksi — yang memandang **ke dalam** data user sendiri (pola, keunikan, potensi fitur analisis), berlawanan arah pandang dengan R&D yang memandang ke luar sistem.
Tanggung jawab: menganalisis data user pada setiap siklus pemicu (analisis pasca-olahraga untuk aktivitas baru, pemindaian deviasi & pola untuk hari data baru, analisis peristiwa baru); menambahkan fitur analisis ke fungsi yang sudah ada lewat usulan terbukti (fitur unggulan pertamanya: Analisis AI Pasca-Olahraga — modulnya sendiri adalah wilayah Computation); menemukan keunikan dengan kekuatan bukti terhitung (jumlah data, besar selisih, kekuatan hubungan); berkonsultasi antar-agen lewat ronde proposal berkala dengan bukti, bukan kesan; menjaga standar bukti pola antarhari dan gerbang statistik pola (sejak D109-G gerbang itu **menegakkan**: pola gagal gerbang otomatis tertahan dari terbit); memindai titik perubahan setiap siklus dengan aturan kekokohan terkunci.
Pemicu: (D89-G) setiap sinkron manual selesai → siklus penuh; (D90-G) peristiwa pada taksonomi 8 jenis — aktivitas-baru, jurnal-baru, lab-baru, rekor-baru, deviasi-aktif, tidur-ekstrem (tidur tercatat < 4,0 jam), pola-baru, pergeseran-pola; plus sapuan mendalam berkala. Tanpa cron: peristiwa di luar sinkron dianalisis pada siklus berikutnya, dan analisis hanya berjalan untuk data yang lolos gerbang.
Keluaran: laporan analisis & wawasan; usulan/rekomendasi fitur analisis ke agen pemilik wilayah; pembelajaran terbukti; DECISION_NEEDED (lewat Orchestrator) untuk hal jangkar/kontrak/skema/kalibrasi/graph/cron; penanda analisis deterministik di blok snapshot analisis pasca-olahraga dan berkas `penanda_analisis.json`.
Tidak boleh: mengubah jangkar, kontrak, skema, kalibrasi, tes, atau kode produksi dengan alasan apa pun; menambah node/edge graph khusus untuk dirinya (usulan terbukanya untuk itu masih belum diputuskan); menjalankan sinkron/deploy/cron; memasukkan data kesehatan user ke layanan eksternal; mengklaim narasi model live di pipeline (narasi terbit adalah templat berbasis fakta terhitung, tanpa panggilan model live); menyentuh produksi lama. Node graph: tidak ada (`[]`).

**8. AI Chat dan Guardrails** — *Tanya AI dengan Prinsip 3 Lapis dan Lantai Faktual* (`agents/ai-chat-guardrails.md`).
Tanggung jawab: menjawab pertanyaan user hanya dari bukti (snapshot terbit Lapis 1–2, dan bila dipicu hasil kueri Lapis 3 yang menyebut angka + tanggal asal); merutekan secara deterministik **sebelum** model dipanggil; menjaga lantai faktual di semua mode termasuk Unhinged; memeriksa setiap draf jawaban dengan pagar sebelum ditampilkan — jawaban gagal lantai faktual dikoreksi atau diblokir; menjaga batas medis (saran gaya hidup/latihan umum boleh, diagnosis tidak); menyimpan MCU/lab hanya lewat pratinjau + konfirmasi eksplisit.
Pemicu: pertanyaan user dari Tanya AI di Space.
Keluaran: konteks terpilih ramping untuk model; draf jawaban + bukti konteks ke pagar; hanya jawaban lulus lantai faktual yang ditampilkan; laporan klaim diblokir/dikoreksi ke Verification Gate dan Diagnostics Supervisor.
Tidak boleh: mengubah prinsip 3 lapis, pemicu Lapis 3, atau lantai faktual (termasuk demi mode Unhinged); menambah sumber konteks di luar snapshot terbit dan kueri riwayat; melewatkan pratinjau/konfirmasi MCU/lab; menulis `history.db`/snapshot/artefak pipeline; mengirim kredensial apa pun ke model. Ia tidak menghubungi Human Gate langsung. Node graph: `ai-router-3layer`, `tool-query-history`, `ai-chat`, `tool-ai-guardrails` (4 node).

**9. Research and Development (R&D)** — *Agen Pendukung Riset dan Usulan Fitur* (`agents/research-development.md`). Agen pendukung di luar pipeline produksi — tanpa node produksi, tanpa edge data — yang meneliti **ke luar** sistem: paper, metode, alat.
Tanggung jawab: meneliti paper dan metode analisis kesehatan/kebugaran serta pendekatan AI/pagar terbaru dengan protokol uji dan bukti; menyusun usulan fitur lengkap dengan dasar bukti, dampak ke graph, risiko, dan biaya terukur; mengaudit graph secara berkala (konsistensi definisi dengan kode, edge palsu/hilang, jangkar yang melonggar); menganalisis pola kegagalan dan menawarkan akar masalah + opsi perbaikan; memegang prinsip urutan **kualitas tertinggi dulu, lalu jalur termurah, lalu tercepat** (jalur gratis adalah bawaan; eskalasi berbayar hanya bila gerbang kualitas jalur gratis terbukti gagal dan manfaatnya terukur); meneliti faktor luar data Garmin (cuaca, kualitas udara, cahaya/jadwal, konsumsi, perjalanan, kejadian hidup) dengan kelas bukti tegas (kausal terbukti / asosiasi konsisten / dugaan lemah); dan menjadi **penerima serta penilai resmi permintaan skill** dari agen lain (Bagian 10) — mencari kandidat, memverifikasi, menguji terukur, memutuskan adopsi/tolak beralasan bukti, dengan seleksi netral sumber (katalog resmi dan GitHub open-source setara; kandidat mirip dibandingkan head-to-head berdasarkan kualitas, bukan asal).
Pemicu: siklus riset/audit berkala; permintaan terarah dari Orchestrator/Diagnostics Supervisor; permintaan skill dari agen lain.
Keluaran: laporan riset/audit; usulan/rekomendasi ke pemilik wilayah; pembelajaran terbukti; DECISION_NEEDED (lewat Orchestrator) untuk hal yang menyentuh jangkar/kontrak/skema/kalibrasi/kode produksi.
Tidak boleh: memutuskan perubahan apa pun di sistem; mengubah apa pun yang dibekukan; menjalankan sinkron/deploy/cron; memasukkan data kesehatan user ke layanan eksternal untuk uji; mengusulkan pelonggaran lantai faktual atau pengambilan data yang tidak dapat diperoleh secara jujur/sah; memasang langsung paket skill yang memicu penandaan keamanan, butuh kredensial, atau butuh aktivasi skrip (naik ke user dulu). Node graph: tidak ada (`[]`); di matriks komunikasi ia sengaja hanya punya jalur langsung ke Diagnostics Supervisor (Bagian 9).

**10. Human Gate** — *user TRI, manusia* (`agents/human-gate.md`). Bukan agen otonom: satu-satunya node manusia di graph, berada "di luar sistem", tidak menerima penugasan otomatis, dan tidak dapat digantikan agen mana pun. Keputusan Human Gate mengikat semua node dan berlaku mulai run berikutnya kecuali user menyatakan lain. Rincian kewenangannya ada di 8.4.

### 8.3 Peran koordinator Muse & larangan D146-G

Di atas kesepuluh agen itu ada peran **koordinator**: Muse sebagai agen induk yang diajak berbicara oleh user sehari-hari. Perannya — sebagaimana ditegaskan berulang kali oleh user — adalah **memetakan** permintaan ke agen pemilik bidangnya, **mendelegasikan** pekerjaan ke pemilik itu, **memverifikasi** hasilnya terhadap bukti, **mencatat**, dan **melaporkan atas nama agen pemiliknya**. Setiap laporan hasil wajib menyebut siapa penanggung jawabnya, siapa pelaksananya, dan tugas didelegasikan oleh siapa ke siapa.

**Larangan D146-G** (keputusan user 2026-12-03, instruksi pukul 14:24 WIB ditegaskan 14:26 WIB sebagai larangan tegas): koordinator **tidak pernah mengambil peran agen rancangan sendiri** — tidak mendiagnosis, memperbaiki hitung, meriset, atau memverifikasi gerbang atas namanya sendiri. Semua pekerjaan dijalankan hanya oleh agen yang piagamnya memiliki jenis perintah itu, dengan **satu pemilik eksekusi per jenis perintah**. Jenis perintah yang tidak mempunyai pemilik dinyatakan terbuka dan dipetakan dulu lewat Orchestrator — tidak dikerjakan secara generik. Sumber: `DECISIONS.md` (entri D146-G).

Konsekuensi praktisnya untuk auditor: jejak pekerjaan di sistem ini seharusnya selalu dapat ditunjuk pemiliknya. Pekerjaan yang "dikerjakan koordinator sendiri" adalah pelanggaran aturan proyek, bukan cara kerja normal.

### 8.4 Human Gate — bagaimana keputusan user masuk

Sumber: `agents/human-gate.md`; `graph/graph.yaml`; `agents.json`.

**Kewenangan eksklusif Human Gate** (mandat sebagai kewenangan, bukan tugas otomatis):

1. Satu-satunya pihak yang boleh mengubah jangkar A1–A10, menaikkan versi graph, dan mengubah kontrak skema snapshot atau skema `history.db`;
2. Satu-satunya pihak yang mengubah kalibrasi produksi lewat Pengaturan — setiap perubahan tercatat di riwayat konfigurasi dan berlaku mulai run berikutnya;
3. Mengonfirmasi setiap penyimpanan catatan MCU/lab — tidak ada simpan tanpa pratinjau dulu dan konfirmasi eksplisit;
4. Menyetujui deploy Space salinan dan perubahan pipeline yang menyentuh kontrak, serta mengaktifkan/mengubah/mematikan cron salinan (keadaan kini: salinan berjalan tanpa cron; sinkron hanya manual);
5. Memutuskan sengketa penilaian antar-agen yang tidak selesai di tingkat Orchestrator, dan memutuskan usulan berlabel DECISION_NEEDED dari agen mana pun;
6. Ditambah daftar eksklusif: mengubah prinsip 3 lapis, lantai faktual AI, aturan tampilan, atau jendela D12; mengubah graph (node, edge, peran, batas putaran, versi); mengaktifkan eksekusi paralel runtime dan otomasi runtime pesan antar-agen; menambah sumber data, layanan berbayar, atau fitur produksi baru; menghapus data historis/mentah/snapshot baik terakhir; mengubah/menambah/melemahkan suite tes dan nilai acuannya (persetujuan perubahan tes harus eksplisit menyebut tes yang berubah).

**Jalur masuknya keputusan:** hanya pesan berjenis DECISION_NEEDED yang ditujukan ke Human Gate, dan hanya Orchestrator yang boleh menjangkaunya sebagai penerus — rantai agen asal → Orchestrator (hop 1) → Human Gate (hop 2); tidak ada rantai lebih panjang dan agen lain tidak menghubungi Human Gate secara langsung. Isi DECISION_NEEDED wajib memuat: hal yang diminta diputuskan, opsi yang tersedia, dampak tiap opsi, **bukti hasil hitung kode** (hipotesis tidak cukup untuk perubahan jangkar), dan tindak lanjut bila disetujui maupun ditolak. Di graph, keputusan masuk lewat edge `outer-loop-supervisor → human-gate` (DECISION_NEEDED) dan keluar antara lain lewat edge `human-gate → calc-baselines` (perubahan kalibrasi lewat Pengaturan).

**Perlindungan terhadap persetujuan semu:** tidak ada agen yang boleh menulis atas nama Human Gate, meniru persetujuannya, atau **menganggap diam sebagai persetujuan**. DECISION_NEEDED yang belum dijawab berarti belum diputuskan; tidak ada kewajiban tanggapan berbatas waktu bagi Human Gate dan tidak ada keputusan yang lahir dari kedaluwarsa. Pekerjaan yang menunggu persetujuan tidak berjalan sebagian — keadaan sah terakhir (snapshot baik terakhir, konfigurasi terakhir, graph versi terakhir) tetap berlaku; DECISION_NEEDED terbuka dicatat Orchestrator dan boleh diingatkan berkala tanpa berubah status. Bila keputusan user bertentangan dengan jangkar, yang berlaku adalah keputusan eksplisit terbaru user — dan Orchestrator wajib mencatatnya sebagai perubahan jangkar/keputusan tercatat **sebelum** diterapkan, agar tidak ada perubahan diam-diam. Persetujuan deploy pun tidak menimpa jendela D12, kecuali user secara eksplisit memutuskan pengecualian D12 itu sendiri. Keputusan untuk salinan ini tidak mengubah produksi lama.

---

## 9. Komunikasi Antar-Agen

### 9.1 Amplop MSG-GBG

Agar komunikasi antar-agen dapat diaudit — bukan percakapan bebas yang hilang — proyek memakai protokol pesan tertulis dengan amplop baku. Sumber utama: `docs/SISTEM_MULTIAGEN.md` Bagian 4; ditegaskan ulang di `docs/SELF_IMPROVING_SYSTEM.md` Bagian 14 dan di registri `agents.json` (blok `comms`).

Format ID pesan: **`MSG-GBG-<YYYYMMDD>-<NNN>`** — awalan tetap MSG-GBG (Garmin BioLab Graph), tanggal, dan nomor urut hari itu. Medan lengkap amplopnya:

| Medan | Isi |
|---|---|
| ID | ID unik pesan ini |
| REF | ID pesan yang dijawab, atau `-` (tanggapan selalu berupa pesan baru yang menunjuk pesan asal) |
| DARI | Id agen pengirim |
| KE | Id agen penerima, atau `broadcast` (siaran — hanya untuk LEARNING_SHARE dan pengumuman perubahan aturan yang sudah diputuskan) |
| JENIS | Salah satu dari 7 jenis di 9.2 |
| TOPIK | Label singkat bergaya kebab-case, misalnya `pola-fail-tes`, `ai:klaim-lapis-3`, `frontend:diagnostik-mobile` |
| PRIORITAS | `normal` atau `tinggi` — `tinggi` hanya untuk risiko snapshot salah terbit, pola kegagalan aktif pada run berjalan, dan klaim AI tak berdasar yang sudah sempat tampil |
| ISI | Ringkas dan spesifik: apa yang diusulkan, dilaporkan, atau diminta |
| BUKTI | Data pendukung: ID tes dan hasil, tanggal data, blok snapshot, berkas laporan — atau persis tulisan "belum ada (HIPOTESIS)" |
| TINDAK LANJUT | Tindakan konkret yang diminta dari penerima |
| BATAS TANGGAPAN | Siklus kerja berikutnya penerima, atau tanggal untuk prioritas tinggi |

Aturan amplop yang mengikat: BUKTI **tidak boleh memuat kredensial** (jangkar A5) dan **tidak boleh memuat angka yang tidak berasal dari hitung kode/kueri deterministik**. Catatan varian jujur dari ekstrak bukti: contoh amplop di dua dokumen lain memakai medan yang sama tetapi tanpa medan REF eksplisit pada baris pertamanya.

### 9.2 Tujuh jenis pesan

Sumber: `docs/SISTEM_MULTIAGEN.md` §4.2.

| Jenis | Arti |
|---|---|
| PROPOSAL | Usulan perubahan cara kerja atau aturan di wilayah penerima |
| PROBLEM_REPORT | Laporan masalah ke pemilik fungsi wilayah masalah itu |
| SOLUTION_OFFER | Tawaran solusi dari pengalaman wilayah pengirim sendiri |
| RECOMMENDATION | Rekomendasi sesuai spesialisasi pengirim, tanpa klaim masalah |
| HELP_REQUEST | Minta bantuan, data, atau keahlian penerima |
| LEARNING_SHARE | Pembelajaran terbukti untuk ditulis balik atau diumumkan |
| DECISION_NEEDED | Hal yang hanya boleh diputuskan Orchestrator (operasional run) atau Human Gate (kontrak, jangkar, skema) |

### 9.3 Matriks routing

Siapa boleh membuka topik baru ke siapa diatur oleh **matriks routing 10 × 10** (baris pengirim × kolom penerima, kesepuluh agen di Bagian 8). Sumber: `docs/SISTEM_MULTIAGEN.md` §4.3. Fakta kunci matriks:

- Baris Human Gate bukan pesan agen: isinya "Keputusan mengikat" ke semua agen dan tidak tunduk pada batas hop.
- R&D **sengaja hanya punya jalur langsung ke Diagnostics Supervisor** (selain jalur usulan lewat supervisor): usulan ke agen produksi selalu lewat penilaian supervisor dulu — peneliti tidak memerintah pelaksana.
- AI Engineer & Insight tidak punya jalur langsung ke Verification Gate, dan **tidak punya jalur perintah ke siapa pun**: semua pesannya usulan, dan DECISION_NEEDED-nya diteruskan Orchestrator ke Human Gate.
- Setiap penerima pesan sah wajib memberi tanggapan; jalur di luar matriks bukan pelanggaran bila berupa **tanggapan** (REF) atas pesan sah — yang dilarang adalah membuka topik baru di luar matriks.

### 9.4 Aturan anti-chaos

Tujuh butir, sumber: `docs/SISTEM_MULTIAGEN.md` §4.4.

1. **Pesan sebaya adalah usulan, bukan perintah.** Tidak ada rantai perintah sebaya; PROPOSAL/RECOMMENDATION/SOLUTION_OFFER hanya menjadi aturan bila penerima menerimanya di wilayah wewenangnya sendiri dan mencatatnya.
2. **Wajib dijawab, maksimum siklus berikutnya.** Bentuk tanggapan hanya tiga: DITERIMA (tindak lanjut + kapan), DITOLAK (alasan tertulis), atau DITERUSKAN (ke siapa, sesuai batas hop). Prioritas tinggi dijawab pada run/siklus berikutnya. Tanggapan = pesan baru dengan REF.
3. **Maksimum 2 hop.** Pesan boleh diteruskan paling banyak 2 kali (pengirim → penerima → pihak ketiga); sesudah hop ke-2 wajib berhenti sebagai keputusan penerima terakhir atau naik menjadi DECISION_NEEDED. Dilarang meneruskan pesan yang rantai REF-nya sudah memuat id agen sendiri (anti putaran balik).
4. **Konflik diputuskan sesuai wilayahnya.** Konflik operasional run diputuskan Orchestrator; konflik yang menyentuh kontrak, jangkar, skema, kalibrasi, atau aturan global diputuskan Human Gate lewat DECISION_NEEDED (Orchestrator hanya meneruskan). Untuk fakta teruji jangkar, putusan gerbang menang atas penilaian pelaksana.
5. **Kontrak selalu naik.** Apa pun yang menuntut perubahan A1–A10, kontrak skema snapshot, skema basis data, atau kalibrasi tidak boleh diselesaikan sebaya — wajib menjadi DECISION_NEEDED ke Human Gate.
6. **Bukti atau HIPOTESIS.** Klaim pola tanpa data wajib menulis `BUKTI: belum ada (HIPOTESIS)`; hipotesis tidak boleh menjadi aturan/cek permanen/dasar eskalasi sampai terkonfirmasi data.
7. **Kuota kesopanan.** Maksimum 3 pesan usulan aktif dari satu pengirim ke satu penerima pada satu waktu; PROBLEM_REPORT berbasis data run/tes tidak termasuk kuota.

**Batas jujur protokol** (dinyatakan berkasnya sendiri): protokol ini adalah "definisi + aturan dokumen + protokol", **bukan runtime**. Tabel pesan persisten belum ada; runtime orkestrasi live, tabel pesan persisten, dan eksekusi paralel sejati semuanya menunggu keputusan user. Sumber: `docs/SISTEM_MULTIAGEN.md` Bagian 6. Protokol ini ditegaskan sebagai **mandat tetap** — dipakai terus-menerus ke depan, bukan percobaan — oleh keputusan D157-G (Bagian 10 dan 11).

### 9.5 Buku besar pesan & registri tanggapan

Pesan-pesan diindeks oleh kode (`learning_cycle.py`, perintah `indeks-pesan`, usulan SI-63) ke berkas **`docs/learning/INDEKS_PESAN.md`**. Keadaan terakhir berkas itu:

- **146 pesan terindeks**;
- **109** di antaranya dengan tanggapan tercatat, **37** belum tercatat;
- **5** di antaranya teralamat meminta-tindakan dan sudah melewati satu siklus kerja — kelimanya disebut persis di registri tanggapan terlambat berkas yang sama (ID mereka tercatat di `INDEKS_PESAN.md`);
- Catatan cakupan berkas yang sama: korpus menyebut **153 ID pesan unik**, tetapi hanya 146 yang mempunyai amplop terstruktur dan terindeks; 7 ID tanpa amplop terstruktur disebut satu per satu di berkas itu.

Dua kejujuran metodologis yang tertulis di berkas indeks dan penting bagi auditor: status tanggapan **diturunkan** dari rujukan tertulis (REF eksplisit, sitasi ID di berkas lain, atau cakupan sitasi rentang) — bukan diklaim; dan "belum tercatat" berarti rujukan tertulisnya tidak ditemukan oleh penurunan itu, **bukan** bukti pesan tidak ditanggapi.

Angka pesan bertumbuh dari waktu ke waktu dan dokumen lama menyimpan angka pada zamannya: dokumen swabelajar Bagian 14 (pagi 2026-12-04) mencatat 107 pesan unik terarsip, dan satu entri registri kesalahan mencatat "126 amplop terindeks" pada zamannya. Angka terakhir yang berlaku adalah **146** dari `INDEKS_PESAN.md`. Sumber: `docs/learning/INDEKS_PESAN.md`; `docs/SELF_IMPROVING_SYSTEM.md` Bagian 14.

---

## 10. Lapisan Swabelajar / Lapis S

### 10.1 Apa itu Lapis S

**Lapis S** (dari *Self-Improving*, "swabelajar") adalah lapisan catatan terstruktur yang membuat sistem — dalam arti tim agen + dokumen + kode pendukungnya — belajar dari kesalahannya sendiri secara tertulis dan terukur. Dokumen induknya adalah `docs/SELF_IMPROVING_SYSTEM.md` (641 baris; mandat awal user 2026-12-02, keputusan D112-G), dan mesinnya adalah `learning_cycle.py`. Siklus belajarnya berputar dalam 7 langkah: **MUAT DIGEST → KERJA → GERBANG & TES → CATAT RUN → KLASIFIKASI kegagalan ke registri → PAPAN SKOR → DIGEST BARU**. Usulan perbaikan mengalir lewat DECISION_NEEDED bila kontraktual → dinilai dalam keadaan bayangan → gerbang manusia bila kontraktual → adopsi tercatat → **dicabut kembali (rollback) bila skornya tidak terbukti membaik**. Prinsip penuntunnya: "'lebih baik' harus terbaca dari angka, bukan klaim" — perbaikan yang skornya tidak membaik dalam 2 siklus penilaian dicabut. Sumber: `docs/SELF_IMPROVING_SYSTEM.md` §1–§3.

Komponen substratnya:

| Komponen | Berkas | Fungsi |
|---|---|---|
| RUN_LOG | `docs/learning/RUN_LOG.jsonl` | Satu baris JSON per run (sinkron, diagnosis, ronde kerja): id run, tanggal, jenis, tes lulus/gagal, pola terbit/ditahan, keberhasilan sinkron, token konteks chat, catatan. Ditulis oleh `learning_cycle.py` dan otomatis oleh `sync.py`. Kolom tak terdokumentasi dibiarkan kosong (null), tidak dikarang. Keadaan terakhir: **87 run** |
| ERROR_REGISTRY | `docs/learning/ERROR_REGISTRY.json` (+ tampilan `.md`) | Registri kesalahan E-01 s.d. E-30 — lihat 10.2 |
| INDEKS_PESAN | `docs/learning/INDEKS_PESAN.md` | Buku besar pesan antar-agen + status tanggapan — lihat 9.5 |
| LEARNING_DIGEST | `docs/learning/LEARNING_DIGEST.md` | Ringkasan pelajaran terbaru + pengawal aktif + sorotan papan skor + usulan terbuka. **Langkah awal resmi setiap siklus agen: baca digest ini sebelum bekerja** |
| SCOREBOARD | `docs/learning/SCOREBOARD.md` | Papan skor tren run-ke-run yang dihasilkan kode dari RUN_LOG |
| IMPROVEMENT_PROPOSALS | `docs/learning/IMPROVEMENT_PROPOSALS.md` | Registri usulan perbaikan SI-01 s.d. SI-76 — lihat 10.3 |
| SKILL_REQUESTS | `docs/learning/SKILL_REQUESTS.md` | Registri permintaan skill — lihat 10.4 |

Sorotan tren terakhir dari papan skor (sumber: `docs/learning/SCOREBOARD.md`; `LEARNING_DIGEST.md`): tes pipeline yang lulus naik dari 109 (satu gelombang awal) menjadi **182** (sinkron terakhir); pola terbit 10 → **21**, pola ditahan 7 → **25**; token konteks chat turun dari 11.129 menjadi **7.983**; sinkron tercatat: 14 sukses, 2 terblokir/gagal. Angka kosong pada papan skor berarti tidak terdokumentasi — tidak dikarang.

### 10.2 Registri kesalahan E-01 s.d. E-30

`ERROR_REGISTRY` mencatat setiap kesalahan/bug/ketidaksesuaian yang ditemukan, dengan medan: id, tanggal, klasifikasi, judul, akar sebab, pengawal (penjaga permanen yang dipasang agar tidak terulang), rujukan, status pengawal, dan pencatat (medan pencatat wajib untuk entri baru sejak keputusan D159-G; entri lama yang pencatatnya tidak terlacak ditandai jujur demikian — baru 1 dari 30 entri yang bernama pencatat, sisanya entri pra-aturan itu). Keadaan terakhir: **30 entri, E-01 s.d. E-30**, dengan status pengawal: **penuh 5, parsial 6, aktif 19** (pengawal "aktif" = penjaga berjalan; "parsial" = penjaga ada tetapi belum lengkap/otomatis; "penuh" = penjaga lengkap dan terverifikasi). Sumber: `docs/learning/ERROR_REGISTRY.json`; `LEARNING_DIGEST.md`.

Tiga entri yang paling menentukan bentuk sistem saat ini:

- **E-21 (pengawal PENUH)** — snapshot sinkron sukses tidak termuat di Space tanpa jejak kegagalan terlihat. Riwayatnya berliku dan tercatat penuh: ditutup penuh → diturunkan aktif saat terulang → ditutup lagi → **dibuka kembali atas bukti hidup user** (tangkapan layar user sendiri) → ditutup penuh atas bukti hidup, bersama E-29. Dari insiden inilah lahir mekanisme **tanda terima muat** (3.6), dengan syarat tanda terima berlaku penuh mulai terbitan sinkron #64.
- **E-29 (pengawal PENUH)** — panel laporan sinkron pernah menampilkan dua turunan status muatan yang bertentangan dalam satu layar. Ditutup bersama E-21: status muatan kini diturunkan dari catatan gerbang tersimpan dan dikunci tes Space.
- **E-30 (pengawal PARSIAL)** — ronde penerapan SI-76 berakhir sebelum langkah deploy selesai, sehingga kode berubah tanpa manifes dan sinkron manual user terblokir gerbang D24. Pengawalnya adalah aturan proses baru keputusan D168-G (Bagian 11); statusnya tetap parsial karena penegakannya masih prosedural, belum ada penegak otomatis. Sumber: `LEARNING_DIGEST.md`.

Pengawal yang belum penuh dan mendapat perhatian khusus di digest: E-11, E-22, E-23, E-25, E-26, E-30. Satu pemantau waktu yang tercatat: kedaluwarsa kunci API Garmin pada 2027-11-27 (sisa 358 hari pada pencatatan terakhir), dengan pemantau yang menembakkan peringatan bila sisa < 180 hari (entri E-27).

### 10.3 Registri usulan SI-01 s.d. SI-76

`IMPROVEMENT_PROPOSALS.md` adalah registri usulan perbaikan bernomor **SI-01 s.d. SI-76** (SI = *Self-Improvement*). Setiap entri mempunyai satu baris Status. Hitungan keadaan terakhir berikut adalah klasifikasi dari frasa awal baris Status tiap entri (hitungan pemeriksa bukti dari berkas, bukan angka yang tertulis sebagai ringkasan di berkas). Sumber: `docs/learning/IMPROVEMENT_PROPOSALS.md`.

| Kelas status | Jumlah | Catatan |
|---|---|---|
| SELESAI (termasuk selesai sebagian/penuh, dibangun, dan "selesai — ditolak pada tahap bayangan") | 34 | Termasuk SI-66 dan SI-69 yang "selesai" berupa **vonis negatif** (model gugur di bayangan) — selesai bukan berarti diadopsi |
| TERBUKA | 22 | Termasuk gerbang penahan SI-36 (lihat Bagian 14) |
| Tahap bayangan/pengukuran/verifikasi selesai, belum tuntas | 8 | Antara lain SI-32, SI-38, SI-41, SI-74, SI-75 |
| DISETUJUI user (diterapkan) | 3 | SI-13, SI-14, SI-76 |
| SEBAGIAN | 3 | SI-44, SI-45, SI-46 |
| DITUTUP | 2 | SI-03, SI-08 |
| AKTIF / DITUNDA / GUGUR / TERSERAP | 1 + 1 + 1 + 1 | SI-07 aktif; SI-31 ditunda; SI-47 gugur di bayangan; SI-48 terserap oleh SI-72 |
| **Total** | **76** | |

Pengusulnya tersebar: usulan SI-01 s.d. SI-65 saja sudah mencakup kesembilan agen kerja. Sumber: `docs/SELF_IMPROVING_SYSTEM.md` Bagian 14.

### 10.4 Permintaan & pemasangan skill — mekanisme aman

**Skill** di konteks proyek ini adalah paket kemampuan/panduan kerja yang dapat dipasang untuk menambal kelemahan agen (misalnya pustaka atau metode tertentu). Aturannya (keputusan D119-G, user 2026-12-02; header `docs/learning/SKILL_REQUESTS.md`):

1. **Hak meminta:** setiap agen boleh meminta skill ke agen R&D (pemegang peran riset) bila menemukan kelemahan pada dirinya/sistem — formatnya entri baru di `SKILL_REQUESTS.md` + pesan HELP_REQUEST bertopik "skill", lengkap dengan bukti celahnya.
2. **Tugas R&D:** cari kandidat (GitHub lewat alat riset + alat web bawaan), verifikasi repo (lisensi, pemeliharaan, isi dibaca), uji coba terukur (bayangan/terisolasi), lalu putusan ADOPSI/TOLAK beralasan bukti, dilaporkan di Laporan Swabelajar siklus berikutnya.
3. **Sumber netral (D122-G):** katalog resmi dan GitHub open-source setara, tanpa prioritas asal; kandidat mirip dibandingkan head-to-head berdasarkan kualitas.
4. **Jalur aman pemasangan yang diizinkan:** arsip dibaca sebagai **data** (bukan unduh-lalu-jalankan), dipasang terisolasi sebagai dokumen, skrip pendamping = **data mati** sampai aktivasi terpisah yang terukur, tanpa kredensial/kunci apa pun.
5. **Naik ke user dulu bila:** paket memicu penandaan keamanan sistem, butuh kredensial/login, atau butuh aktivasi skrip eksekusi.
6. **Sapuan berkala (SI-65):** mekanisme tidak hanya menunggu pengajuan — setiap siklus belajar/riset wajib memuat sapuan kebutuhan skill ke semua agen pemilik bidang; agen tanpa celah dicatat eksplisit "tidak ada celah yang dirasakan" + alasannya.

Dua permintaan yang terproses sampai putusan (sumber: `docs/learning/SKILL_REQUESTS.md`):

- **SR-01 — DITOLAK untuk pemasangan.** Permintaan metode verifikasi keadaan live aplikasi dari dalam. Vonis R&D: celahnya adalah **metode, bukan skill yang bisa dipasang** — aplikasi tidak tersaji lewat HTTP di mesin ini (entri E-11) sehingga kandidat alat peramban terblokir platform, dan tidak ada kandidat katalog/GitHub yang bidangnya verifikasi semacam itu. Gantinya direkomendasikan metode internal tiga lapis, yang tindak lanjutnya dieksekusi sebagai usulan SI-64 (selesai). Tidak ada yang dipasang; tidak ada kredensial/aktivasi skrip yang terlibat.
- **SR-02 — DIUJI → DIADOPSI.** Kemampuan pencarian literatur terprogram (basis data literatur OpenAlex). Status awalnya tergantung kunci API OpenAlex gratis lewat jalur aman (Secure Vault/konektor) — kebutuhan kredensial naik ke user, sesuai aturan. Sesudah kunci tersedia, uji live (keputusan D162-G) membuktikan: panggilan nyata pertama berhasil (HTTP 200); satu rekaman uji cocok penuh dengan registri paper proyek; kelengkapan metadata 10 teratas pada 3 topik tinggi (DOI 90–100%, abstrak 70–80%, sitasi/tahun/penulis 100%); 12/12 panggilan berhasil dalam kolam batas laju harian. Bentuk adopsinya: jalur baku = helper konektor proyek (tanpa dependensi pihak ketiga); pustaka pyalex dinilai "layak terbatas" dan terkunci di lingkungan terisolasi. Terpasang sebagai **dokumen konektor + helper, bukan skill**. Sumber: `docs/research/UJI_SR02_OPENALEX_2026-12-04.md`.

### 10.5 Aturan LANGSUNG vs PERLU KEPUTUSAN

Inti tata kelola swabelajar (keputusan D113-G, user 2026-12-02; `docs/SELF_IMPROVING_SYSTEM.md` §7):

- Setiap siklus wajib menghasilkan **Laporan Swabelajar** ke user — ringkasan usulan agen, proses belajar, dan perbaikan skill/cara kerja. Sifatnya **laporan informasi, bukan permintaan persetujuan**, dan isinya dilaporkan **di chat**, bukan hanya disimpan di dokumen. Setiap laporan menyebut penanggung jawab, pelaksana, dan rantai delegasi; setiap kode internal wajib disertai penjelasan makna awam pada penyebutan pertama.
- **LANGSUNG** (keputusan tidak penting — dijalankan lewat Orchestrator tanpa menunggu user): pilihan metode di dalam modul yang sudah disetujui, penambahan tes/cek, perbaikan redaksi/dokumentasi, urutan kerja internal, adopsi pelajaran ke digest, perbaikan cara kerja agen yang tidak mengubah kontrak.
- **PERLU KEPUTUSAN** (keputusan penting — tetap DECISION_NEEDED ke user sebelum dijalankan): perubahan kontrak/skema data, ambang gerbang statistik/kualitas, kalibrasi beku, jangkar beku, penghapusan fitur/pola terbit, apa pun yang mengubah janji tampilan ke user secara berarti — dan, ditegaskan di dokumen mandat riset, termasuk **kredensial & data keluar ke pihak luar** serta penyalaan autopilot/publikasi.
- **Aturan keraguan:** bila ragu termasuk penting atau tidak, perlakukan sebagai penting (naikkan) — jangan menebak turun.
- **Batas keselamatan yang tidak boleh diubah sistem sendiri:** jangkar beku A1–A10; kalibrasi beku; ambang gerbang statistik; kontrak tes (tes tidak dilemahkan untuk lulus). "Tidak ada pembelajaran yang melemahkan gerbang."

### 10.6 Mandat riset berkelanjutan — 6 dimensi & irama kompetitor

Keputusan D156-G (user, 2026-12-04 00:38 WIB) memberi mandat tetap: sistem dipertahankan seperti sekarang, dan riset + optimasi terus berjalan di **enam dimensi**. Dokumen mandatnya: `docs/AGENDA_RISET_BERKELANJUTAN.md`; juga `docs/SELF_IMPROVING_SYSTEM.md` §13. Pemilik tiap dimensi:

| Dimensi | Pemilik |
|---|---|
| UI/UX (tampilan & pengalaman pengguna) | Frontend QA & UI/UX — lintasan Mode Pengguna desktop + ponsel 390px, bahasa awam, aksesibilitas |
| Data | Data Ingestion — penjemputan Garmin, kelengkapan/finalitas, integritas penyimpanan mentah + `history.db`, field baru API |
| Statistik | AI Engineer & Insight bersama Computation; penilaian gerbang oleh Verification Gate |
| Komputasi | Computation — kinerja/durasi sinkron, ukuran snapshot, arsitektur tes, efisiensi API, utang teknis |
| AI | AI Chat Guardrails bersama AI Engineer & Insight — konteks chat 3 lapis < 8.000 token, cek angka, sitasi terverifikasi, lantai faktual; prinsipnya "model mengusulkan/menyusun, kode menghitung, gerbang memutuskan" |
| ML (pembelajaran mesin) | Computation bersama AI Engineer & Insight; riset dipimpin R&D — selalu bayangan-dulu dan head-to-head; model yang tidak mengalahkan pembanding dinyatakan gugur |

Riset lintas dimensi/audit dipimpin R&D; diagnosis insiden oleh Diagnostics Supervisor; orkestrasi/pencatatan oleh Orchestrator.

**Irama kerja** (dinyatakan sebagai usulan irama, **bukan** jadwal otomatis/cron): pemicu peristiwa (sesudah setiap sinkron manual selesai; penilaian ulang gerbang saat data bertambah ≥ 7 hari; saat insiden; atas permintaan user kapan pun); siklus riset berkala bergiliran satu dimensi per siklus; tinjau lintas dimensi berkala pada irama lebih jarang; dan titik kalender pertumbuhan data (90 hari pada 29 Des 2026, 180 hari pada 29 Mar 2027, 235 hari pada 23 Mei 2027, 365 hari pada 30 Sep 2027).

**Irama kompetitor 2×/bulan:** riset perkembangan AI & kompetitor industri kesehatan ditetapkan user (2026-12-04 10:55 WIB) berjalan **dua kali sebulan**, memantau: (a) perkembangan model AI terbaru, (b) perkembangan AI di industri kesehatan/wearable termasuk kompetitor — disebut persis: Coros, Polar, Suunto, Whoop, Oura, dan Garmin sebagai pembanding kandang sendiri, (c) fitur terbaru kompetitor, (d) potensi implementasinya untuk sistem ini. Pemilik: R&D (pemimpin) bersama AI Engineer & Insight dan Computation. Pelaksanaan perdana: 2026-12-04 (dokumen `docs/research/RISET_PERKEMBANGAN_AI_KOMPETITOR_2026-12-04.md`; melahirkan usulan SI-66 s.d. SI-71). Siklus berikutnya menilai perubahan sejak dokumen terakhir.

**Standar bukti mandat:** semua angka dihitung kode; perbandingan head-to-head dengan ukur sebelum–sesudah; yang tidak terbukti positif dibalik/ditandai; vonis negatif sah dan dicatat; klaim literatur hanya dari sumber terverifikasi; skill hanya dipakai untuk bidangnya sendiri. **Batas mandat:** tidak mengubah kontrak/skema, ambang, kalibrasi beku, jangkar, aturan terbit, atau janji tampilan; produksi tidak disentuh; mandat bukan persetujuan atas butir tertahan mana pun dan tidak membuat jadwal otomatis. Sumber: `docs/AGENDA_RISET_BERKELANJUTAN.md` §3, §5, §6.

---

## 11. Tata Kelola & Disiplin

### 11.1 Kelas keputusan

Semua keputusan proyek dicatat bernomor di `DECISIONS.md`, dan setiap keputusan, penambahan fitur, dan perubahan berarti dicatat juga di `CHANGELOG.md` **pada ronde yang sama** (aturan tetap user, ditegaskan 2026-12-02) — terstruktur dari awal, supaya konteks pengembangan utuh dan dapat dilanjutkan oleh tim/model lain. Kode keputusan yang muncul di dokumen ini:

- **D… / D…-G** — keputusan tercatat. Nomor tanpa akhiran adalah keputusan generasi awal proyek induk; nomor berakhiran `-G` adalah keputusan di salinan Graph. Keputusan terakhir saat dokumen ini ditulis: **D168-G** (Bagian 14).
- **SI-…** — usulan perbaikan di registri swabelajar (Bagian 10.3). Usulan bukan keputusan: ia baru berlaku sesudah kelasnya diproses (LANGSUNG oleh Orchestrator, atau PERLU KEPUTUSAN ke user).
- **E-…** — entri registri kesalahan (Bagian 10.2).
- **T… / S… / AG… / R… / H…** — ID tes (Bagian 12): T = tes pipeline, S/AG = tes Space, R = tes laporan, H = tes hermetik.
- **MSG-GBG-…** — pesan antar-agen (Bagian 9).
- **A1–A10** — jangkar beku graph (Bagian 7.3); **G01–G04/K01** — pemeriksaan gerbang (Bagian 3.4).

Kelas tindakan mengikuti pembagian di 10.5: hal kontraktual (kontrak/skema, ambang gerbang, kalibrasi, jangkar, penghapusan fitur/pola terbit, perubahan berarti janji tampilan, kredensial & data keluar, autopilot/publikasi) selalu **PERLU KEPUTUSAN** user; sisanya **LANGSUNG** lewat Orchestrator dengan pelaporan. Penomoran keputusan sendiri dijaga konvensi reservasi nomor (agar dua ronde paralel tidak mengambil nomor yang sama — pelajaran dari tabrakan nomor yang tercatat sebagai kesalahan E-23).

### 11.2 Kontrak tes & preseden D145-G, ditutup SI-76

**Kontrak tes** adalah aturan bahwa suite tes adalah gerbang yang tidak boleh dilemahkan: tes tidak diubah agar lulus, nilai acuan tidak digeser agar cocok, dan kegagalan tes dibaca sebagai sinyal tentang kode/data — bukan tentang tesnya.

**Preseden D145-G** (2026-12-03, atas persetujuan eksplisit user pukul 13:44 WIB) menetapkan jalan keluar yang sah dan sempit dari kebuntuan itu: **ekspektasi tes boleh direvisi bila diagnosis membuktikan kegagalannya bukan cacat mekanisme** — melainkan nilai beku yang kalah oleh data yang bergerak sah. Pada preseden itu, ekspektasi empat tes (T80/T84/T121/T126) direvisi setelah diagnosis membuktikan blok data nyata identik dan yang berubah hanyalah data yang memang bergerak; **kode produksi tidak berubah** — hanya berkas tes + pencatatan. Sejak itu, revisi semacam ini adalah prosedur tercatat dengan syarat diagnosis + persetujuan, bukan pengecualian diam-diam. Jalur yang sama dipakai lagi kemudian (pola keputusan D148-G untuk ekspektasi beku pola yang bergerak sah).

**SI-76** (diterapkan lewat D168-G) adalah penerapan terbaru semangat yang sama pada tes T136: bukan melonggarkan tes, melainkan membuatnya **mengatakan dengan tepat apa yang ia bandingkan** (kandidat vs tersimpan, dua mode berlabel, prasyarat identitas gagal-tertutup, dan sub-cek informatif yang tidak pernah menggagalkan) — rincian di 5.4 dan 12.2.

### 11.3 Aturan penutupan ronde E-30 / D168-G

Dari insiden E-30 lahir **aturan proses baru** (keputusan D168-G, 2026-12-04, user menyetujui rancangan SI-76 pukul 14:08 WIB):

1. Ronde yang mengubah kode pipeline **tidak ditutup sebelum pemeriksaan manifes (`check-manifest`) LULUS pada keadaan akhir ronde yang sama**;
2. Suite syarat-penutupan **ditunggu di dalam ronde** (bukan diserahkan ke run berikutnya);
3. Laporan akhir ronde **wajib menyebut status manifes secara eksplisit**.

Insiden pemicunya sendiri ditutup pada ronde yang sama: deploy manifes diselesaikan, kelas kesalahan baru E-30 dicatat, dan aturan di atas ditetapkan. Sumber: `DECISIONS.md` (D168-G); `CHANGELOG.md` (Entri 103-G — entri changelog terakhir saat dokumen ini ditulis).

### 11.4 Aturan cadangan

Pekerjaan berisiko di proyek ini didahului cadangan yang terverifikasi sidiknya. Bukti yang tercatat di berkas graph: sebelum penyalinan Graph dibuat, cadangan penuh wilayah produksi dibuat dan sidik gabungan SHA-256-nya diverifikasi **identik** (867 berkas) — cadangan itu disebut persis di `graph/graph.yaml` (medan `sumber_salinan.cadangan`). Di dalam run sinkron, disiplin yang sama muncul sebagai staging kandidat + karantina `blocked/`: keadaan baik terakhir tidak pernah ditimpa sebelum penggantinya terbukti lulus, dan kandidat gagal disimpan sebagai bukti, bukan dihapus tanpa jejak. Auditor yang membutuhkan daftar cadangan berkala lengkap harus memintanya dari catatan operasional proyek; ekstrak bukti untuk dokumen ini tidak memuat jadwal cadangan tersendiri.

### 11.5 D12 & klarifikasi salinan

**D12** (keputusan 28 November 2026) adalah **jendela larangan pasang**: tidak ada pemasangan build Space atau perubahan pipeline produksi dalam rentang **15 menit sebelum sampai 15 menit sesudah** jadwal cron produksi (06:30, 12:30, 21:30 WIB) — yaitu jendela terlarang 06:15–06:45, 12:15–12:45, 21:15–21:45 WIB; pekerjaan yang bersinggungan menunggu run cron selesai. Sumber: `DECISIONS.md` (entri D12); teks jendela yang sama tercatat di `graph/graph.yaml` dan `agents.json`.

**Klarifikasi untuk salinan — dicatat dengan presisi bukti:** kalimat klarifikasi persis berbunyi "D12 adalah aturan proyek produksi; penerapannya ke salinan hanyalah kehati-hatian opsional" **tidak ditemukan** di `DECISIONS.md` maupun `CHANGELOG.md` wilayah salinan ini (pemeriksa bukti mencarinya dan menandainya TIDAK DITEMUKAN). Fakta pendukung yang **terverifikasi di berkas** adalah: salinan Graph tetap **tanpa cron** (antara lain entri D94-G/D95-G), dan D131-G menegaskan salinan tidak memiliki cron terjadwal — hanya pemicu saat aplikasi dibuka yang kemudian juga dimatikan. Sementara itu, berkas graph salinan sendiri menulis jendela D12 sebagai "berlaku juga untuk salinan ini". Jadi keadaan terdokumentasi yang dapat diaudit adalah: **D12 tertulis mengikat salinan di dokumen graph, salinan tidak mempunyai cron yang menjadi alasan asli aturan itu, dan klarifikasi "opsional" tidak ditemukan tertulis di registri keputusan salinan.** Auditor sebaiknya memperlakukan titik ini sebagai ketidakcocokan dokumentasi yang terbuka (lihat juga Bagian 14), bukan sebagai fakta yang sudah selesai. Sumber: ekstrak bukti tata kelola & tes, bagian 1 (D12 dan klarifikasinya); `graph/graph.yaml`.

### 11.6 Prinsip 3 lapis jawaban data

Untuk setiap jawaban tentang data user — oleh chat AI maupun oleh agen yang melaporkan ke user — berlaku prinsip 3 lapis yang sama (jangkar A6, dirinci di 6.2): keputusan harian hanya dari 14 hari terakhir (Lapis 1); penilaian tren dari agregat bulanan (Lapis 2); dan klaim tentang tanggal di luar jendela, bulan tertentu, "tahun ini", atau rekor **wajib didahului kueri** ke riwayat penuh (Lapis 3), menyebut angka dan tanggal asalnya — dan bila tanggal itu tidak mempunyai data, jawabannya menyatakan itu dengan jujur, bukan mengarang angka. Sumber: `graph/graph.yaml` (A6); `ai_guardrails.py` (aturan klaim jembatan).

---

## 12. Pengujian

### 12.1 Empat suite & keadaan terakhir

Sistem mempunyai empat suite tes yang berjalan pada tempatnya masing-masing. Keadaan terakhir yang terdokumentasi:

| Suite | Berkas | Jumlah & hasil terakhir | Sumber |
|---|---|---|---|
| Pipeline | `tests_pipeline.py` (+ payload resmi `tests_payload.json`) | **182 tes: 182 PASS / 0 FAIL / 0 WARN** pada run terakhir (payload bertanggal 2026-12-04 17:16 WIB). ID tes tertinggi: **T149** | `tests_payload.json`; `tests_pipeline.py` |
| Space | suite tes Space (ID S…/AG…) | **120 tes: 119 PASS / 1 WARN / 0 FAIL**. Satu-satunya non-PASS adalah S04 WARN — memang demikian menurut desain (garis dasar sandbox). Tes baru ronde logger AG88–AG92 semua PASS | `docs/research/BANGUN_LOGGER_KONTEKS_SI72_SI39_2026-12-04.md` |
| Laporan | `tests_report.py` | **16/16 PASS** (ID terdaftar antara lain R01–R09 dan R16; R16 adalah tes baru ronde logger: baris kejadian hidup di PDF hanya memuat label + jam/durasi terhitung — teks asli tidak dirender) | `tests_report.py`; dokumen bangun logger yang sama |
| Hermetik | `tests_hermetik.py` | **6/6 PASS** (lapisan H01–H06: menilai perilaku kode dari contoh data beku/fixtures — putar-ulang parse payload nyata, simpan + idempotensi, wawasan dari fixture, konvensi label, aturan titik perubahan, ketiadaan jujur) | `tests_hermetik.py`; dokumen bangun logger yang sama |

Konteks riwayat terdekat (agar angka terakhir tidak dibaca sebagai "selalu hijau"): gerbang sinkron #68 sebelumnya mencatat 182 tes dengan **180 PASS / 2 FAIL** (dua kegagalan kelas peringatan yang terdiagnosis dan terbukti sembuh sendiri pada run berikutnya); dan saat ronde pembangunan logger dicatat, suite pipeline sempat menunjukkan 176 PASS / 6 FAIL yang keenamnya adalah warisan isi snapshot lama (akar yang sama, sudah diperbaiki dan bangun ulangnya lulus). Sumber: `docs/research/CEK_GERBANG68_2026-12-04.md`; `CHANGELOG.md` (Entri 102-G).

Disiplin dua lapisan tes (usulan SI-10): lapisan **hermetik** menilai perilaku kode dari fixture beku (tidak bergantung keadaan live), sedangkan lapisan **keadaan** menilai artefak live (snapshot terbit vs hitung segar). Pemisahan ini membuat kegagalan dapat dibaca: gagal di hermetik = kode berubah perilaku; gagal di keadaan = data/keadaan bergerak.

### 12.2 Pembuktian mutasi

Suite ini tidak hanya dijalankan — ia **diuji apakah benar-benar bisa gagal**. Dua pembuktian mutasi terakhir yang terdokumentasi:

1. **Mutasi anggaran konteks (gerbang #68).** Pada salinan snapshot #68, medan perkiraan token sengaja disetel 8.012 (di atas anggaran 8.000): mekanisme tes T129(a) menghasilkan **tepat 1 pelanggaran** berbunyi aturan anggaran — membuktikan rantai pemeriksaan anggaran bekerja ujung-ke-ujung. Snapshot #68 asli divalidasi bersih (0 pelanggaran; konteks chat 7.983 token), dan blok radar #68 dibuktikan identik persis dengan hitung segar. Sumber: `docs/research/CEK_GERBANG68_2026-12-04.md`.
2. **Pembuktian rancangan SI-76.** Lima pembuktian dijalankan untuk rancangan tes T136 dua mode: putar-ulang kontra-faktual atas kasus #68, **kontrol negatif mutasi**, regresi mode live, dan uji pengaman identitas lulus di pohon asli; pembuktian sinyal sub-cek (f) lulus di pohon salinan — catatan (f) menyebut persis medan dan tanggal yang dimutasi (2026-11-11) sementara T136 tetap PASS, persis perilaku yang dirancang. Suite penuh ronde itu: 182 PASS / 0 FAIL / 0 WARN. Sumber: `docs/research/PENERAPAN_SI76_RANCANGAN_A_2026-12-04.md`.

### 12.3 QA Mode Pengguna — desktop + 390 piksel

Selain tes berkode, setiap ronde QA frontend wajib memuat **Lintasan Mode Pengguna**: penguji berjalan sebagai pengguna sungguhan (mengklik semua tombol, menjalankan skenario nyata) dan menilai fungsi-sesuai-janji-label, kejelasan isi, ambiguitas, dan momen kebingungan — pada **desktop dan lebar ponsel 390 piksel** sekaligus (target sentuh minimum 44 piksel, kartu satu kolom, panel/drawer lebar layar di ponsel). Keluarannya adalah laporan orang pertama bertingkat: **Mengganggu / Membingungkan / Sekadar kurang enak**. Sumber mandat: piagam `agents/frontend-qa-uiux.md`; keputusan D98-G/D99-G.

Contoh hasil terakhir (ronde logger konteks SI-72/SI-39; sumber: `docs/research/BANGUN_LOGGER_KONTEKS_SI72_SI39_2026-12-04.md`): audit tata letak mobile lolos dengan **0 piksel meluap**. Temuan: *Mengganggu* — tidak ada. *Membingungkan (ringan)* — (i) dua kartu logger selalu tampil penuh di atas panel chat sehingga kotak mengetik jauh di bawah pada layar ponsel (usulan: kartu penjelas bisa diciutkan secara menetap; kartu memori dipindah ke bawah panel chat); (ii) satu kartu menulis "Belum ada catatan konteks" tepat di atas daftar "Baru kamu catat" — terasa bertentangan pada pandangan pertama. *Sekadar kurang enak* — chip ketuk-cepat berukuran 40 piksel, di bawah sasaran sentuh ideal 44 piksel (walau di atas chip formulir lama 36 piksel). Kedua usulan struktural dicatat untuk ronde berikutnya dan **tidak** dikerjakan pada ronde itu — dicatat apa adanya sebagai utang yang terlihat.

---

## 13. Keamanan & Privasi

### 13.1 Kredensial: jalur aman & larangan tampil

- **Jalur kredensial resmi adalah Secure Vault** (alur penangkapan kredensial aman milik platform) dan konektor resmi — bukan chat, bukan berkas proyek. Contoh terverifikasi di berkas: permintaan skill SR-02 tertahan sampai kunci API OpenAlex (gratis) diserahkan **lewat jalur kredensial aman (Secure Vault/konektor)**, dan kebutuhan kredensial itu sendiri diklasifikasikan sebagai hal yang naik ke user. Sumber: `docs/learning/SKILL_REQUESTS.md`.
- **Kunci tidak pernah tampil** (jangkar A5): kunci API/token Garmin & Gemini tidak pernah muncul di UI, konsol, log, data mentah tersimpan, snapshot, atau konteks AI chat; kunci Gemini hanya di penyimpanan lokal browser user. Penegakannya berlapis dan dapat diperiksa:
  - Pindai kredensial **K01** adalah bagian dari gerbang sinkron: pola token JWT / `ApiKey …` / `Bearer …` dipindai pada snapshot kandidat dan berkas mentah; nilai rahasianya sendiri tidak disimpan oleh pemindai. Sumber: `sync.py`.
  - Semua teks kesalahan yang ditulis ke `sync_status.json` melewati fungsi penyuntingan rahasia (`redact`). Sumber: `sync.py`.
  - Amplop pesan antar-agen melarang BUKTI memuat kredensial (Bagian 9.1).
  - Berkas konfigurasi yang diperiksa pemeriksa bukti **tidak memuat** kunci API/token/kata sandi apa pun (hanya nama kunci penanda tanggal kedaluwarsa kunci yang berkaitan dengan kredensial). Sumber: `config.json` (ekstrak bukti kode & sinkron).
  - Kedaluwarsa kredensial sendiri dipantau: kunci API Garmin berakhir 2027-11-27 dan pemantau menembakkan peringatan bila sisa masa berlaku < 180 hari (entri E-27) — lahir dari pelajaran bahwa kedaluwarsa kredensial pernah tidak terlihat.

### 13.2 Aturan data keluar mesin

- **Klasifikasi:** "kredensial & data keluar ke pihak luar" termasuk daftar **PERLU KEPUTUSAN** — tidak ada data yang boleh keluar mesin/layanan proyek tanpa keputusan user. Sumber: `docs/SELF_IMPROVING_SYSTEM.md` §13; `docs/AGENDA_RISET_BERKELANJUTAN.md` §4.
- **Larangan agen:** agen riset dan agen wawasan dilarang memasukkan data kesehatan user ke layanan eksternal, termasuk untuk uji coba. Uji metode baru berjalan lokal (lingkungan terisolasi) atau pada data sintetis. Sumber: `agents/research-development.md`; `agents/ai-engineer-insight.md`.
- **Konteks chat adalah satu-satunya bahan yang dikirim ke model**, dan isinya dibatasi konstruksi (Bagian 6.2): tanpa hasil tes, tanpa detail aktivitas mentah, dan — sejak logger hidup — **tanpa teks asli catatan user** (hanya medan terstruktur). Sumber: `chat_context.py`.
- **Dua butir yang diminta brief tetapi TIDAK DITEMUKAN di berkas bukti:** (1) vonis tertulis tentang tingkatan gratis (free tier) Gemini sebagai jalur pengiriman data, dan (2) penutupan jalur "Direct Gemini" untuk logger. Keenam berkas bukti yang menjadi bahan dokumen ini tidak memuat kedua hal itu — ekstrak bukti hanya menegaskan kunci Gemini hidup di penyimpanan lokal browser (A5) dan bahwa kebutuhan kredensial/data-keluar selalu naik ke user. Dokumen ini **tidak mengarang** vonis tersebut: auditor yang memerlukannya harus meminta dokumen keputusan aslinya dari proyek (kemungkinan di `DECISIONS.md` atau dokumen riset jalur model), dan ketiadaan ini dicatat sebagai celah bukti di Bagian 14.

### 13.3 Data Space di `app.db`

Aplikasi Space menyimpan data operasionalnya sendiri (keadaan aplikasi, termasuk salinan snapshot yang dimuat dan data fitur Space) di basis data aplikasinya (`app.db` di sisi Space), terpisah dari `history.db` pipeline yang menjadi sumber kebenaran. Batas yang ditegakkan graph: Space tidak menulis `history.db`/snapshot pipeline secara langsung (tanpa-edge nomor 3), dan satu-satunya tulisan balik Space ke rumah pipeline yang terdokumentasi kontraknya adalah **tanda terima muat** (3.6) serta penulisan lewat alur resmi (jurnal/logger lewat modul pipeline, Pengaturan lewat `config_store`). Catatan kejujuran cakupan: ekstrak bukti untuk dokumen ini tidak membaca skema `app.db` — rincian tabelnya berada di luar berkas bukti dan harus diminta dari kode Space bila auditor memerlukannya.

### 13.4 Privasi subjek data

Data di sistem ini adalah data kesehatan satu orang (user sendiri), di wilayah kerja pribadi user, untuk pemakaian user sendiri. Jurnal/logger menyimpan teks asli user hanya di tabel `life_events` lokal; log koreksi logger sengaja tidak menyalin isi entri yang dihapus; laporan PDF untuk dokter dibuat lokal dan disajikan sebagai berkas jadi, bukan dikirim ke mana pun oleh sistem. Tidak ada mekanisme berbagi ke pihak ketiga yang terdokumentasi di berkas bukti.

---

## 14. Keadaan Kini per 2026-12-04

### 14.1 Potret keadaan terakhir

| Butir | Keadaan | Sumber berkas |
|---|---|---|
| Sinkron terakhir | **Nomor 69** — pemicu `manual`, mulai 2026-12-04 17:12:45 WIB, selesai 17:16:50 WIB (durasi 244.472 ms), status sukses, gerbang **lulus**, kode keluar 0, tanpa peringatan; hitungan data: baru 0 / berubah 1 / sama 96 | `sync_status.json` |
| Tanda terima muat | Cocok dengan terbitan #69 (sidik sama; dimuat ±7 detik sesudah selesai) | `tanda_terima_muat.json` |
| Versi konfigurasi | **9** (diperbarui 2026-12-04 12:50 WIB; alasan: preset logger konteks — total 13 preset kejadian hidup) | `config.json` |
| Keputusan terakhir | **D168-G** (aturan penutupan ronde + SI-76 diterapkan) — tidak ada keputusan bernomor lebih tinggi | `DECISIONS.md` |
| Entri changelog terakhir | **Entri 103-G** (2026-12-04 — SI-76 diterapkan; suite 182/182; insiden blokir manifes 16:28 ditutup) | `CHANGELOG.md` |
| Data riwayat | 65 hari sejak 2026-10-01 (61 final, 4 sementara) | `sync_status.json` |
| Tes pipeline | 182/182 PASS pada run terakhir | `tests_payload.json` |
| Pola terbit | Keluarga W: 11 dari 30; keluarga P: 10 dari 16; total pola terbit pada papan skor: 21, ditahan 25 | `snapshot.json`; `SCOREBOARD.md` |
| Konteks chat | 7.983 dari anggaran 8.000 token (4 baris indeks tertua dibuang penegakan) | `chat_context.json` |
| Buku besar pesan | 146 pesan terindeks; 109 bertanggapan tercatat | `docs/learning/INDEKS_PESAN.md` |
| Registri kesalahan | 30 entri (E-01 s.d. E-30); pengawal penuh 5 / parsial 6 / aktif 19 | `docs/learning/ERROR_REGISTRY.json` |
| Registri usulan | 76 usulan (SI-01 s.d. SI-76) | `docs/learning/IMPROVEMENT_PROPOSALS.md` |
| Log run swabelajar | 87 run | `docs/learning/RUN_LOG.jsonl` |
| Radar anomali | Status terakhir "tenang", 0 sinyal | `snapshot.json` |
| Baseline detak malam | Belum aktif penuh (13 dari minimum 14 malam valid) | `snapshot.json` (blok `hrMalam`) |

Durasi fase run #69 memberi gambaran biaya satu sinkron penuh: penarikan data ±50 detik, kelengkapan ±23 detik, pembangunan snapshot ±33 detik, dan **fase tes ±134 detik** — fase tes adalah bagian terbesar dari ±4 menit total run. Sumber: `sync_status.json` (medan `faseDurasiMs`).

### 14.2 Ketidakcocokan angka yang ditemukan (brief vs berkas bukti)

Sesuai aturan penulisan dokumen ini, angka berkas bukti yang dipakai, dan ketidakcocokannya dicatat di sini:

1. **Nomor sinkron terakhir: brief menyebut #68; berkas bukti menunjukkan #69.** `sync_status.json` dan `tanda_terima_muat.json` sama-sama mencatat sinkron **69** sebagai run terakhir (2026-12-04 17:12–17:16 WIB, lulus penuh 182/182). Angka #68 di brief adalah keadaan satu run sebelumnya (gerbang #68: 180 PASS / 2 FAIL). Dokumen ini memakai **#69**.
2. **Tidak ada ketidakcocokan lain pada angka-angka utama brief**: manifes 68 berkas, graph 23 node/27 edge, data 65 hari, konfigurasi versi 9, keputusan terakhir D168-G, buku besar 146 pesan, usulan SI-01 s.d. SI-76, dan suite 182/120/16/6 semuanya cocok dengan berkas bukti masing-masing.

Ketidakcocokan dokumentasi lain yang ditemukan **di dalam** berkas sumber sendiri (bukan brief), dicatat agar auditor tidak mengutip angka basi:

3. **Jangkar A3 masih menyebut "85/85 PASS"** — bunyi historis dari masa penulisan graph; suite kini 182 tes. Jangkar A4 masih menyebut "config v6" — konfigurasi kini versi 9. Isi aturan kedua jangkar tetap berlaku; nomor/angka di teksnya basi.
4. **Dokumen swabelajar Bagian 14 menyimpan angka zamannya**: 107 pesan terarsip, 29 entri kesalahan, 71 run — semuanya keadaan pagi 2026-12-04 sebelum ronde-ronde hari itu; keadaan terakhir adalah 146 pesan, 30 entri, 87 run.
5. **Klarifikasi D12 untuk salinan** ("hanya kehati-hatian opsional") tidak ditemukan tertulis di registri keputusan salinan, sementara dokumen graph menulis D12 berlaku juga untuk salinan — lihat 11.5.
6. Sembilan piagam agen masih menyebut "graph versi 1.0" pada catatan versinya, sementara berkas graph yang berlaku adalah versi 1.1 (isi graph tidak berubah antara 1.0 dan 1.1 selain lapisan multi-agen, tetapi penyebutan versinya tidak seragam).

### 14.3 Tumpukan keputusan terbuka (ringkas)

Sumber: `docs/learning/IMPROVEMENT_PROPOSALS.md`.

- **SI-36 — TERBUKA, dan merupakan gerbang penahan.** Usulan anggaran uji berganda gabungan lintas keluarga pola + disiplin lihat-berulang. Kelasnya PERLU KEPUTUSAN karena mengubah mekanika/ambang gerbang. Ia menahan beberapa usulan lain: penerbitan SI-32 (ESS) dan SI-41 (profil jeda pola) menunggu SI-36, dan hitung bayangan SI-56/SI-74 mensyaratkan SI-36 diputuskan lebih dulu.
- **SI-32 — tahap bayangan selesai, penerbitan TERBUKA.** ESS terbukti dapat mengubah vonis 2 pola (5.8); menerapkannya ke gerbang resmi menunggu keputusan user (dan SI-36).
- **SI-38 — pengukuran selesai, label tampil TERBUKA.** Laju dasar radar sudah terukur dan terkoreksi (5.4); menampilkan label frekuensi jujur itu di kartu user menunggu keputusan user.
- **SI-44 — tahap pakai DITOLAK USER UNTUK SEKARANG (D166-G).** Bukan lagi menunggu keputusan: status konformal **tidak** dipakai sebagai syarat/label resmi; bahan terkait berstatus "terukur, tidak dipakai", dengan penanda tinjau ulang di sekitar 90 hari data (±29 Des 2026).
- Di luar empat itu, 22 usulan berstatus TERBUKA (daftar di 10.3), termasuk kelompok SI-50 s.d. SI-62 yang sebagian besar menunggu data/keputusan.

### 14.4 Batas & kekurangan yang diketahui

Dinyatakan apa adanya dari berkas bukti:

1. **Data masih muda.** 65 hari riwayat membatasi segalanya: baseline detak malam belum cukup malam valid (13/14); substrat kesenjangan persepsi dan konteks-sebagai-penjelas **belum punya data sama sekali** (0 hari perasaan pagi dari minimum 8; 0 entri jurnal) sehingga jalur hitungnya baru terbukti pada data sintetis; jurnal dan catatan lab yang kosong membuat laju ikutan radar terbaca 0 karena basis belum terisi.
2. **Graph bukan runtime.** Eksekusi tetap Python serial satu proses; gerbang dan pelaksana masih satu proses `sync.py` (temuan GB-G02); tidak ada tabel pesan persisten dan tidak ada orkestrasi live — protokol agen adalah dokumen + disiplin, ditegakkan oleh koordinator dan pencatatan, bukan oleh mesin.
3. **Pagar AI sebagian berupa aturan untuk model yang sama** (temuan GB-G03) — risiko Goodhart diakui tertulis di graph sendiri; pemeriksa angka/sitasi deterministik (6.3) adalah penyeimbangnya, tetapi pemeriksa arah belum menilai pola keluarga P dan hanya menilai kalimat berfrasa pembanding yang membedakan.
4. **Pengawal belum penuh.** 6 dari 30 entri kesalahan berpengawal parsial (termasuk E-30 yang penegakannya masih prosedural/manual) dan 19 "aktif" yang penjaganya berjalan tetapi belum terverifikasi penuh; kesegaran substrat belajar pernah basi dalam < 24 jam (E-26) dan sebagian disiplin pengarsipan pesan masih manual.
5. **Verifikasi Space terbatas platform.** Aplikasi tidak tersaji lewat HTTP di mesin ini sehingga garis dasar visual otomatis (Playwright) tidak bisa dibuat (E-11); verifikasi live mengandalkan metode internal tiga lapis dan bukti hidup user — insiden E-21 menunjukkan penutupan pernah dinyatakan dari bukti uji, lalu dibuka kembali oleh bukti hidup.
6. **Daftar tab Space lengkap tidak terdokumentasi** di dokumen yang diperiksa (4.3/6.1), dan dua butir keamanan yang diminta brief (vonis tingkatan gratis Gemini; penutupan jalur Direct Gemini untuk logger) tidak ditemukan di berkas bukti (13.2) — keduanya celah dokumentasi/bukti, apa pun keadaan sebenarnya di lapangan.
7. **Satu orang, satu perangkat, satu akun.** Seluruh kalibrasi dan pola adalah personal; tidak ada klaim generalisasi ke orang lain, dan sistem memang tidak dirancang untuk itu.

### 14.5 Vonis negatif penting (yang gugur / ditolak / tidak terbukti)

Sistem ini mencatat vonis negatifnya dengan angka, dan dokumen audit ini menganggap daftar ini sebagai bukti kesehatan metodenya:

- **TabPFN — GUGUR** (SI-66): hanya menang 1 dari 4 tugas (syarat ≥ 3) dan waktu jalan 1.463,8 detik melebihi batas 1.200 detik.
- **TimeRCD — GUGUR** (SI-69): kesepakatan harian Spearman −0,1255 melawan syarat 0,5; hari acuan hanya peringkat 38.
- **MOMENT — GUGUR** (SI-47): Spearman rata-rata 0,4968 melawan ambang 0,5 — **tidak dibulatkan ke atas**.
- **EBM untuk pasangan beban → HRV — TIDAK LAYAK**: kalah dari pembanding linear sederhana (7,222 vs 7,027), walau untuk pasangan tidur → Body Battery ia layak di bayangan.
- **Set kalibrasi beragam (konformal keragaman) — TIDAK TERBUKTI LEBIH BAIK**: justru lebih jauh dari target cakupan daripada set kronologis biasa (−6,82 poin melawan ambang keunggulan +2,0).
- **CUSUM — BELUM LOLOS** kalibrasi; alarm ambang longgarnya tidak terkonfirmasi koreksi FDR.
- **Bobot-AI-sebagai-fakta — ditolak sebagai prinsip**: tidak ada tempat di sistem ini di mana bobot/keluaran model diperlakukan sebagai fakta; model hanya menyusun bahasa dari angka terhitung, dan setiap metode model wajib mengalahkan pembanding sederhana di bayangan sebelum boleh diusulkan (mandat riset, 10.6). Usulan yang menyentuh ambang/kontrak tetap PERLU KEPUTUSAN walau model "yakin".
- **Pemakaian konformal sebagai label resmi — DITOLAK USER UNTUK SEKARANG** (SI-44/D166-G), dengan penanda tinjau ulang berbasis pertumbuhan data.
- **Pola P5 — DIPENSIUNKAN** sesudah hitung ulang melemahkannya (5.3); pola W15b tercatat pernah terbit dengan bukti paling tipis lalu gugur gerbang (entri E-09) — keduanya menjadi pengawal permanen, bukan dihapus dari catatan.

---

## 15. Panduan Audit untuk LLM Eksternal

Bagian ini ditujukan untuk penilai otomatis (model bahasa eksternal) maupun auditor manusia yang akan memeriksa sistem ini lebih lanjut. Pertanyaan-pertanyaan di bawah disusun per bidang risiko; untuk tiap pertanyaan disebutkan berkas yang sebaiknya diminta/dibaca agar jawaban dapat diverifikasi, bukan diterima sebagai klaim.

### 15.1 Konsistensi arsitektur

1. Apakah klaim "satu sumber kebenaran" (A1) benar-benar ditegakkan kode — adakah modul hitung yang membaca data mentah atau snapshot, bukan `history.db`? (Periksa impor dan jalur baca di modul-modul Bagian 4; bandingkan dengan daftar tanpa-edge di `graph/graph.yaml`.)
2. Apakah graph versi 1.1 masih sesuai dengan kode hari ini — adakah node/edge yang sudah tidak menggambarkan kenyataan (misalnya node ambient yang menjalankan modul v2 tetapi bernama modul lama)? (Bandingkan `graph/graph.yaml` dengan docstring modul terkait.)
3. Apakah pemisahan "gerbang vs pelaksana satu proses" (GB-G02) menimbulkan risiko nyata: dapatkah jalur pembangunan snapshot memengaruhi hasil tes atas snapshot yang sama prosesnya? (Baca `sync.py` dan `tests_pipeline.py`, khususnya penanda `GARMIN_GATE_KANDIDAT` dan prasyarat identitas T136(e0).)
4. Apakah daftar blok snapshot yang divalidasi kontrak (daftar bukan-tertutup, 3.7) menyisakan blok tampil yang tidak divalidasi sama sekali? Blok mana, dan apakah blok itu memuat angka yang dibaca user/AI?

### 15.2 Lubang tata kelola

5. Apakah ada jalur perubahan kalibrasi/kontrak yang tidak melewati Human Gate — misalnya penulisan `config.json` di luar `config_store.py`, atau penulisan manifes di luar gerbang deploy? (Telusuri semua penulis kedua berkas itu.)
6. Seberapa kuat aturan penutupan ronde D168-G ditegakkan, mengingat pengawal E-30 masih **prosedural**? Apa yang mencegah ronde berikutnya ditutup manusia dalam keadaan lelah dengan manifes belum lulus — adakah penegak otomatis di cek substrat?
7. Apakah preseden revisi ekspektasi tes (D145-G) mempunyai syarat diagnosis yang cukup ketat agar tidak menjadi jalan pintas melemahkan tes? Periksa riwayat revisi ekspektasi sesudah preseden itu di `CHANGELOG.md`/`DECISIONS.md`: berapa kali dipakai, dan apakah tiap kalinya diagnosisnya tertulis.
8. Apakah larangan koordinator mengambil peran agen (D146-G) mempunyai bukti kepatuhan yang dapat diperiksa (rantai delegasi di laporan), atau hanya norma tertulis?
9. Ketidakcocokan D12 (11.5) dan angka basi di jangkar A3/A4 (14.2): apakah proyek mempunyai mekanisme penyegaran dokumen jangkar, atau dokumen beku memang dibiarkan basi dengan sengaja? Mana yang lebih berisiko bagi auditor berikutnya?

### 15.3 Risiko statistik

10. Keluarga uji FDR: keluarga W memakai keluarga 30 uji — apakah keluarga itu didefinisikan **sebelum** melihat hasil (pra-registrasi), dan apakah penambahan pola baru di masa depan akan mengubah keluarga secara surut? Apa status usulan SI-36 (anggaran uji berganda **lintas** keluarga) terhadap risiko ini?
11. Baseline 28 hari dengan minimum 14 sampel dan saringan per metrik SI-18: apakah perubahan saringan itu sendiri pernah divalidasi head-to-head (berapa peringatan yang berubah karena saringan, bukan karena data)?
12. ESS menunjukkan 2 pola akan berubah vonis bila diterapkan — pola mana, dan apakah menahan keputusan ESS (SI-32/SI-36) berarti pola yang kini terbit sebagian berdiri di atas sampel efektif yang lebih kecil dari yang tampak?
13. Radar anomali: ambang z 1,5 dan aturan ≥ 2 sinyal — apakah laju dasar terukur (pantau 6,1 dan waspada 1,4 per 30 hari) konsisten dengan yang dijanjikan labelnya ke user? Bila label frekuensi jujur (SI-38) suatu hari disetujui, angka mana yang akan tampil?
14. Konformal radar mengukur 0 hari terflag pada q = 0,10/0,20 — apakah itu bukti radar sudah konservatif, atau bukti metode konformal dengan 64 hari kalibrasi memang belum berdaya? Apakah penanda tinjau ulang 90 hari cukup?
15. Matrix profile dan EBM masih bayangan: apakah ada risiko "bayangan abadi" — metode yang tidak pernah dipromosikan tetapi terus memakan biaya hitung dan perhatian? Siapa yang memutuskan penghentian substrat bayangan?

### 15.4 Keamanan

16. Pindai K01 memakai pola teks (JWT/`ApiKey`/`Bearer`): kredensial dalam bentuk lain (misalnya kunci tanpa awalan itu, atau terpotong di batas potongan berkas) apakah tertangkap? Adakah uji mutasi untuk pemindai ini?
17. Kunci Gemini di penyimpanan lokal browser: ancaman apa yang diterima secara sadar dengan pilihan itu, dan apakah konteks yang dikirim ke model pernah diuji mengandung data di luar daftar blok terpilih (uji konstruksi `chat_context.py` — apakah ia menguji **ketiadaan** medan, atau hanya kehadiran)?
18. Jalur penulisan balik dari Space (jurnal, logger, Pengaturan, tanda terima): apakah setiap jalur memvalidasi di sisi pipeline, atau ada yang percaya validasi sisi aplikasi? Khususnya logger: apakah pasangan (kelas, preset) di luar peta benar-benar ditolak di semua titik masuk?
19. Berkas bukti tidak memuat vonis tingkatan gratis Gemini dan penutupan jalur Direct Gemini untuk logger (13.2): mintalah dokumen keputusannya. Bila tidak ada, itu sendiri adalah temuan — data konteks chat adalah data kesehatan, dan jalur modelnya harus terdokumentasi.
20. Apakah `app.db` sisi Space (13.3) memuat data kesehatan turunan, dan bila ya, apakah perlakuannya (cadangan, retensi, akses) setara dengan `history.db`?

### 15.5 Titik gagal tunggal

21. **Satu proses `sync.py`** menjalankan penyerapan, hitungan, tes, dan gerbang. Bila proses ini rusak diam-diam (bukan gagal keras), pemeriksaan independen apa yang tersisa? Apakah tanda terima muat + cek substrat cukup sebagai detektor luar-proses?
22. **Satu orang (Human Gate)** adalah satu-satunya pemegang keputusan kontraktual dan satu-satunya sumber jurnal/logger/pengecualian sakit. Apa yang terjadi pada mutu baseline dan pola bila jurnal berhenti diisi berbulan-bulan — apakah sistem menurunkan klaimnya secara otomatis, atau tetap tampil sepercaya sebelumnya?
23. **Satu akun/satu API Garmin** dengan kunci yang kedaluwarsa pada tanggal tetap (2027-11-27): apakah pemantau 180 hari (E-27) mempunyai jalur perpanjangan yang terdokumentasi, atau sistem akan berhenti berdata pada tanggal itu?
24. **Satu berkas manifes** menjaga integritas 68 berkas kode, tetapi penulis manifesnya sendiri (`deploy_tools.py`) berada **di luar** manifes (3.5). Siapa menjaga penjaga itu?
25. **Satu koordinator** (Muse) memetakan, mendelegasikan, mencatat, dan melaporkan seluruh pekerjaan agen. Apakah ada artefak (buku besar pesan, digest, papan skor) yang memungkinkan pihak luar merekonstruksi pekerjaan **tanpa** koordinator — dan apakah artefak itu cukup segar (bandingkan risiko E-26)?

---

## Glosarium

Semua kode dan istilah proyek yang muncul di dokumen ini, dengan padanan maknanya.

**Kode keputusan & registri**

| Kode | Makna |
|---|---|
| D… / D…-G | Keputusan tercatat di `DECISIONS.md`. Akhiran `-G` = keputusan di salinan Graph. Contoh: D12 = jendela larangan pasang; D131-G = pemicu sinkron otomatis dimatikan; D145-G = preseden revisi ekspektasi tes; D146-G = larangan koordinator mengambil peran agen; D156-G = mandat riset berkelanjutan 6 dimensi; D157-G = mandat komunikasi antar-agen permanen; D158-G = perbaikan anggaran konteks + ekspektasi beku; D166-G = pemakaian konformal sebagai label resmi ditolak untuk sekarang; D167-G = logger konteks SI-72 + preset SI-39; D168-G = aturan penutupan ronde + SI-76 diterapkan |
| SI-… | Usulan perbaikan (*Self-Improvement*) di registri `IMPROVEMENT_PROPOSALS.md`, nomor 01–76. Contoh: SI-36 = anggaran uji berganda lintas keluarga (terbuka, penahan); SI-72 = Logger Konteks Persepsi; SI-76 = perbaikan tes T136 dua mode |
| E-… | Entri kesalahan di `ERROR_REGISTRY`, nomor 01–30. Contoh: E-21 = snapshot sukses tidak termuat; E-30 = ronde ditutup sebelum deploy manifes selesai |
| SR-… | Permintaan skill di `SKILL_REQUESTS.md`. SR-01 ditolak (celah metode, bukan skill); SR-02 diadopsi (pencarian literatur OpenAlex) |
| MSG-GBG-… | ID pesan antar-agen: `MSG-GBG-<tanggal>-<nomor urut>` |
| T… / S… / AG… / R… / H… | ID tes: T = pipeline; S dan AG = Space; R = laporan; H = hermetik |
| G01–G04, K01 | Pemeriksaan gerbang sinkron: G01 jumlah data tidak turun; G02 tanggal terbit cocok; G03 ringkasan kandidat cocok dengan basis data; G04 jendela tepat 14 hari; K01 pindai kredensial |
| GB-G01…G05 | Temuan kesesuaian graph atas dirinya sendiri, tercatat di `graph/graph.yaml` |
| A1–A10 | Jangkar (anchor) beku graph — aturan yang tidak boleh diubah agen; hanya lewat keputusan user |

**Istilah sistem**

| Istilah | Makna |
|---|---|
| Space | Aplikasi web pribadi tempat user melihat data dan berinteraksi (chat, jurnal, Diagnostik, Pengaturan) |
| Snapshot | Berkas ringkasan terstruktur (`snapshot.json`, skema versi 7) berisi semua hasil hitung yang boleh ditampilkan Space; hanya terbit bila lulus gerbang |
| Staging / kandidat | Salinan kerja sementara (`.staging/`) tempat run sinkron mengolah data sebelum diputuskan terbit atau blokir |
| Gerbang (gate) | Rangkaian pemeriksaan yang memutuskan snapshot kandidat terbit atau dikarantina |
| Blokir / karantina `blocked/` | Nasib kandidat yang gagal gerbang: dipindah ke folder karantina sebagai bukti; snapshot baik terakhir tetap terbit |
| Manifes (D24) | Daftar sidik SHA-256 68 berkas kode (`code_manifest.json`); penjaga yang menghentikan sinkron bila kode berubah di luar deploy resmi |
| Tanda terima muat | Berkas kecil dari sisi Space (`tanda_terima_muat.json`) yang membuktikan snapshot terbitan terakhir benar-benar dimuat aplikasi |
| Human Gate | User (TRI) sebagai satu-satunya pemegang keputusan kontraktual di graph |
| Orchestrator | Agen pengatur run sinkron (dalam pipa: `sync.py`) sekaligus simpul penerus keputusan; dalam percakapan sehari-hari, peran koordinator dipegang Muse atas nama sistem agen — dengan larangan D146-G |
| Lapis S | Lapisan swabelajar (*Self-Improving*): registri kesalahan, log run, digest, papan skor, registri usulan, registri permintaan skill |
| Bayangan (shadow) | Keadaan metode/model percobaan: dihitung dan dicatat untuk dinilai, tidak tampil ke user, tidak memengaruhi keputusan resmi |
| Mode Pengguna | Lintasan QA sebagai pengguna sungguhan (desktop + ponsel 390px) dengan laporan bertingkat Mengganggu/Membingungkan/Sekadar kurang enak |
| LANGSUNG / PERLU KEPUTUSAN | Dua kelas tindakan swabelajar: dijalankan Orchestrator dengan pelaporan, vs wajib keputusan user lebih dulu (DECISION_NEEDED) |

**Istilah data & statistik**

| Istilah | Makna |
|---|---|
| history.db | Basis data SQLite lokal, sumber kebenaran tunggal, riwayat sejak 2026-10-01 |
| life events | Jurnal kejadian hidup harian (13 preset: sakit, perjalanan, kafein sore, dst.) yang dapat memengaruhi baseline dan penafsiran pola |
| Baseline | Nilai "biasanya" pribadi: median 28 hari sebelumnya; penyimpangan diukur dengan z robust berbasis MAD |
| MAD / sd robust | Simpangan mutlak median × 1,4826 — ukuran sebaran yang tahan pencilan |
| Keluarga W / keluarga P | Dua keluarga pola: W = korelasi antarukuran; P = hubungan antarhari berjeda satu hari (penghubung kejadian) |
| FDR (Benjamini–Hochberg) | Koreksi pengujian berganda yang mengendalikan proporsi penemuan palsu di antara pola yang diterbitkan; ambang nilai-p terkoreksi < 0,05 |
| Selang kepercayaan 95% | Rentang ketidakpastian korelasi; pola terbit mensyaratkan rentang ini tidak menyentuh 0 |
| ESS | Ukuran sampel efektif — jumlah sampel setelah dihukum karena data berurutan saling mirip |
| Konformal | Metode mengubah skor ketidakwajaran menjadi nilai-p berdasarkan peringkatnya di antara hari-hari kalibrasi |
| TRIMP / ATL / CTL / TSB / ACWR | Ukuran beban latihan: TRIMP = beban per sesi berbasis detak; ATL = beban akut 7 hari; CTL = beban kronis 42 hari; TSB = CTL − ATL; ACWR = rasio beban akut terhadap kronis |
| HRV / RHR / SpO2 | Variabilitas detak jantung / detak jantung istirahat / saturasi oksigen darah |
| Kesiapan (M1) | Skor gabungan 0–100 (bobot HRV 0,35; RHR 0,20; tidur 0,25; beban 0,15; respirasi 0,05; batas maksimum 33 pada kondisi buruk tertentu) |
| Diskord / motif | Pada matrix profile: potongan deret paling tidak biasa / paling berulang dalam sehari |
| EBM | *Explainable Boosting Machine* — model pembelajaran mesin aditif yang dapat dijelaskan ("model kaca") |
| TabPFN / MOMENT / TimeRCD | Tiga model luar yang diuji di bayangan dan **gugur** (Bagian 14.5) |
| Cek-angka v3 | Pemeriksa deterministik pasca-jawaban chat: memeriksa angka, arah klaim, dan sitasi sebelum jawaban tampil |
| Logger Konteks (SI-72) | Jalur pencatatan konteks hidup lewat percakapan, dengan taksonomi 10 kelas, jenjang konfirmasi, dan jendela koreksi 48 jam |
| MCU | *Medical check-up* — pemeriksaan kesehatan menyeluruh; catatan lab/MCU hanya tersimpan lewat pratinjau + konfirmasi eksplisit |

---

*Akhir dokumen. Dokumen ini adalah rangkuman audit berbahan enam berkas ekstrak bukti terverifikasi bertanggal 2026-12-04; untuk setiap klaim keadaan penting, berkas sumber aslinya disebut di tempat klaim itu muncul dan dapat diminta dari proyek.*
