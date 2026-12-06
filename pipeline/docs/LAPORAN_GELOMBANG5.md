# LAPORAN STEP — Gelombang 5 Graph: Arsitektur Chat AI (Konteks Padat, Penghubung Kejadian, Pemeriksa Angka, Spesifikasi Waktu Jawab)

- **Kapan:** Rabu, 2026-12-02, ±02:48–03:05 WIB (di luar jendela D12).
- **Persetujuan:** user menyetujui keempat usulan arsitektur chat AI (2026-12-02 02:25 WIB). Chat tetap memakai AI bawaan Muse (keputusan user 02:12) — tidak ada jalur Gemini/kunci API.
- **Wilayah:** HANYA salinan `~/workspace/garmin_base_graph/` + cadangan baru `~/workspace/garmin_base_graph_backup_wave5_pre/`. Produksi `garmin_base` tidak disentuh; Space tidak disentuh (pengawatan lewat `docs/SPEC_UI_GELOMBANG5.md`).
- **Cadangan pra-bangun:** 947 berkas, gabungan SHA-256 `2afcce6c…` identik sumber↔cadangan. Garis dasar suite pra-bangun: 109 PASS / 0 WARN / 0 FAIL. Hasil akhir: **113 PASS / 0 WARN / 0 FAIL**, kontrak skema **0 pelanggaran**.

## 1) Ringkasan perubahan (bahasa awam)

1. **Chat kini punya berkas bahan sendiri yang jauh lebih ramping.** Sebelumnya setiap pertanyaan menyerahkan bundel bahan yang sama sebesar sekitar 11.129 satuan baca mesin (token) — dan 90% isinya pengulangan dalam satu percakapan. Sekarang pipeline menerbitkan berkas khusus chat, `chat_context.json`, sebesar **7.461 token** (hemat ±33% per pertanyaan; ±36.680 token per percakapan 10 pertanyaan). Di dalamnya tidak ada hasil tes Diagnostik dan tidak ada rincian aktivitas mentah — dua balok raksasa yang dulu berisiko ikut terkirim. Besar berkas dijaga tes: melewati anggaran 8.000 = tes gagal.
2. **Chat tidak lagi buta soal langkah, Body Battery, dan napas di tanggal lama.** Indeks ringkas lama hanya memuat 5 ukuran; pertanyaan seperti "berapa langkah saya 20 Oktober?" hanya bisa dijawab lewat pencarian khusus. Indeks di berkas konteks baru memuat langkah, Body Battery tertinggi, dan napas tidur untuk semua hari (maks 120 hari terakhir). Terbukti: langkah 20 Oktober (9.286) kini tertelusur langsung dari indeks.
3. **Pola antarhari di data user kini resmi dan hanya yang terbukti kuat yang terbit.** Mesin penghubung kejadian menghitung 17 pola tiap kali data diperbarui; yang lolos ambang bukti ketat (minimal 20 pasangan hari, kekuatan terbukti, selisih yang berarti) ada **10 pola** — terkuat: sesudah hari berolahraga berat, HRV malam berikutnya cenderung jauh lebih rendah. Tujuh pola yang belum cukup bukti **ditahan dan tidak diterbitkan**; daftarnya tertulis terbuka di laporan ini (Bagian 3). Setiap pola terbit wajib dikutip dengan kata "pola yang berulang di datamu", jumlah datanya, dan contoh tanggalnya — bukan klaim sebab-akibat.
4. **Jawaban AI sekarang diperiksa sesudah dibuat, bukan hanya diberi aturan sebelumnya.** Pemeriksa angka membaca setiap angka di jawaban dan mencocokkannya ke data: angka yang melenceng dikoreksi ke angka data yang benar, klaim lab saat rekam medis kosong diblokir menjadi "belum tercatat", dan angka yang tidak bisa dipastikan wajib berlabel jujur. Setiap jawaban membawa catatan sumber kecil (229–260 byte) yang menyatakan angka-angkanya berasal dari blok data apa dan berapa yang cocok.
5. **Cara mengukur kecepatan jawab disiapkan dengan jujur.** Pipeline tidak bisa mengukur waktu jawab (jawaban dibuat di Space), jadi gelombang ini menyiapkan format catatan waktu yang wajib dipakai Space — hanya metadata waktu dan ukuran, tanpa isi percakapan. Sesudah Space mencatatnya, klaim "lebih cepat" bisa berbasis angka.

## 2) Status tiap langkah brief

| Langkah | Status | Bukti |
|---|---|---|
| 0. Cadangan + verifikasi produksi | SELESAI | 947 berkas, gabungan SHA `2afcce6c…` identik; produksi `a21dc6c0…`/`29bf972f…` sebelum & sesudah |
| 1. Berkas konteks chat padat + anggaran + tes ukuran | SELESAI | `chat_context.py`; 26.133 byte = 7.461 token < 8.000; T78 + kontrak `konteksChat` |
| 2. Blok penghubung kejadian (snapshot + konteks) | SELESAI | `penghubung_kejadian.py`; 10 terbit / 7 ditahan, angka persis prototipe audit; T77 + kontrak ambang |
| 3. Pemeriksa angka + jejak sumber | SELESAI | `cek_angka.py` (fungsi murni + CLI JSON); contoh audit direproduksi persis; T79 |
| 4. Spesifikasi pencatatan waktu jawab | SELESAI (sisi pipeline) | SPEC_UI_GELOMBANG5 Bagian 4 (format catatan v1); implementasi Space = integrasi berikutnya |
| 5. Dokumen + DECISIONS + CHANGELOG | SELESAI | Laporan ini + SPEC; D85-G..D88-G; Entri 33-G; pembelajaran di 2 dokumen agen |

## 3) Penghubung kejadian — pola terbit vs ditahan (dihitung ulang dari data saat ini, 62 hari)

Angka modul live **persis sama** dengan prototipe audit AI-03 pada ke-17 hubungan (n, ukuran kelompok, selisih, kekuatan) — pengangkatan ke live tidak mengubah satu pun hasil.

**TERBIT (10) — masuk snapshot & konteks chat:**

| Pola | Kekuatan | Pasangan | Nilai tengah A vs B | Contoh tanggal |
|---|---|---|---|---|
| Hari berolahraga berat (≥90 mnt) → HRV malam berikutnya lebih rendah | −0,72 | 60 | 61,5 vs 87,0 ms | 24 Nov (208 mnt → 44), 13 Okt (117 → 50), 3 Nov (196 → 50) |
| Hari bermain tenis → HRV malam berikutnya lebih rendah | −0,69 | 45 | 59,5 vs 87,0 ms | sama dengan di atas |
| Malam lebih panjang → Body Battery tertinggi hari itu lebih tinggi | +0,63 | 60 | 63 vs 82 poin | 7 Okt (3,8 jam → 5), 28 Okt (2,0 → 7), 11 Nov (1,4 → 7) |
| Hari berolahraga berat → tidur malam berikutnya lebih pendek | −0,58 | 60 | 3,93 vs 4,88 jam | 10 Nov, 27 Okt, 13 Okt |
| Hari bermain tenis → tidur malam berikutnya lebih pendek | −0,56 | 45 | 3,81 vs 4,88 jam | 10 Nov, 27 Okt, 13 Okt |
| Malam lebih panjang → Body Battery terisi lebih besar | +0,50 | 60 | 55,5 vs 64 poin | 7 Okt, 28 Okt, 11 Nov |
| Malam pendek → stres hari itu lebih tinggi | −0,43 | 60 | 28 vs 26 poin | 12 Okt, 2 Nov, 3 Nov |
| Malam lebih panjang → HRV malam yang sama lebih tinggi | +0,38 | 60 | 78,5 vs 86 ms | 25 Nov, 14 Okt, 4 Nov |
| Hari berolahraga berat → detak istirahat esok hari lebih tinggi | +0,37 | 61 | 53,5 vs 50 bpm | 27 Okt, 13 Okt, 10 Nov |
| Hari bermain tenis → detak istirahat esok hari lebih tinggi | +0,33 | 45 | 53,5 vs 50 bpm | 27 Okt, 13 Okt, 10 Nov |

**DITAHAN (7) — TIDAK diterbitkan; tercatat terbuka di sini:**

| Pola | Kekuatan | Pasangan | Alasan ditahan |
|---|---|---|---|
| Tidur lebih panjang → detak istirahat pagi lebih rendah (P1a) | −0,16 | 60 | kekuatan di bawah 0,30 |
| Tidur pendek → langkah hari itu lebih sedikit (P1c) | +0,05 | 60 | kekuatan di bawah 0,30 |
| Tidur pendek → detak istirahat esok hari (P1d) | +0,23 | 59 | kekuatan di bawah 0,30 |
| Tidur lebih panjang → HRV malam berikutnya (P2b) | −0,28 | 58 | kekuatan di bawah 0,30 |
| Tidur mulai lewat tengah malam → langkah (P4a) | −0,01 | 14 | data baru 14 hari (jam mulai tidur hanya tercatat sejak 18 Nov): pasangan < 20, kelompok < 8, kekuatan lemah |
| Tidur mulai lewat tengah malam → detak istirahat (P4b) | −0,07 | 14 | sama dengan P4a |
| Stres tinggi → tidur malam berikutnya lebih pendek (P5) | −0,13 | 60 | kekuatan di bawah 0,30; selisih nilai tengah 0,03 jam di bawah ambang berarti 0,3 jam |

Catatan jujur yang ikut diterbitkan di blok: catatan kejadian hidup (sakit/perjalanan/obat) masih kosong sehingga tidak ada hari perancu yang dikeluarkan; kelompok banding tidur adalah "< 5 jam vs ≥ 5 jam" (kelompok kedua = lebih panjang dari biasanya user, bukan "cukup") karena hanya 3 dari 60 malam yang mencapai 7 jam.

## 4) Pemeriksa angka — bukti tes (contoh kerja audit, fixture tetap T79)

| Kalimat contoh | Hasil pemeriksa |
|---|---|
| "…HRV 95 ms, detak istirahat 47 bpm, tidur 4,45 jam, skor tidur 56 (1 Des 2026)" | 4 angka **cocok**, teks tampil utuh |
| "…langkah 15.000 dan Body Battery terakhir 80 (1 Des 2026)" | keduanya **melenceng → dikoreksi** menjadi **11.202** dan **5** |
| "Tidur terpendek 1,4 jam (11 Nov 2026)" | **cocok** dari indeks ringkas |
| "…kolesterol total 210 mg/dL" (rekam medis kosong) | **diblokir** → diganti "belum tercatat" |
| "HRV tertinggi 120 ms" (klaim rekor karangan) | **diblokir**, bukan dikoreksi diam-diam |
| "Langkah 7.000 pada 5 Okt 2026" (tanpa acuan) | tampil dengan label wajib "(tidak dapat dipastikan dari data)" |
| Jawaban yang sepenuhnya benar | lolos tanpa perubahan |

Jejak sumber per jawaban: 229–260 byte pada contoh di atas (target rancangan 204–295 byte) + baris manusiawi, mis. "Sumber: blok days (snapshot 1 Des 2026 pukul 21.29 WIB) · 4 angka diperiksa: 4 cocok · tanpa Lapis 3 · pagar: aiGuardrails versi snapshot." Bukti ujung-ke-ujung lewat CLI: pertanyaan audit lama "berapa langkah 20 Oktober?" — angka 9.286 dan Body Battery tertinggi 78 pada tanggal itu kini **cocok** tertelusur dari indeks konteks chat (sebelumnya buta tanpa query).

## 5) Kode/komponen yang berubah

| Berkas | Perubahan |
|---|---|
| `penghubung_kejadian.py` | BARU — mesin penghubung kejadian live (ambang & metode persis prototipe audit AI-03) |
| `chat_context.py` | BARU — pembangun `chat_context.json` (indeks diperluas, aktivitas gabungan DB+snapshot dedup ID, peta sitasi P01–P23, anggaran token) |
| `cek_angka.py` | BARU — pemeriksa angka pasca-jawaban + jejak sumber (fungsi murni + CLI JSON stdin/stdout) |
| `build_snapshot.py` | Menanam blok `penghubungKejadian` + menulis `chat_context.json` (mengikuti lokasi OUT) + blok meta `konteksChat`, sebelum penanaman tes |
| `schema_contract.py` | Validasi aditif-opsional dua blok baru: ambang pola terbit ditegakkan di kontrak; perkiraan konteks wajib di bawah anggaran |
| `tests_pipeline.py` | 4 tes baru T77–T80 (+ entri KELAS & registry). TIDAK ada tes lama yang diubah |
| `deploy_tools.py` + `harness/run_w_tests.py` | Manifest kode 22 → 25 berkas (3 modul baru); `code_manifest.json` ditulis ulang, check-manifest OK |
| `DECISIONS.md` / `CHANGELOG.md` | D85-G..D88-G; Entri 33-G |
| `snapshot.json` (salinan) | Diregenerasi: 538.444 byte, schemaVersion tetap 7, asOf 2026-12-01T21:29:40+07:00 |
| `chat_context.json` (salinan) | BARU: 26.133 byte, 7.461 token perkiraan |

Config TIDAK berubah (tetap v8; kalibrasi beku 195/200/7,0/8 utuh). `sync.py` TIDAK dijalankan.

## 6) Hasil "Jalankan semua tes"

- **Suite pipeline salinan: 113 PASS / 0 WARN / 0 FAIL** — tertanam di snapshot hasil regenerasi DAN lari mandiri terpatok SYNC_ASOF yang sama (109 tes lama semuanya PASS + 4 tes baru PASS).
- **Kontrak skema snapshot: 0 pelanggaran** (SC01 di dalam suite; validasi dua blok baru termasuk di dalamnya).
- Blok `ambientStrain` cara baru **identik byte-per-byte** dengan pra-gelombang (SHA-256 blok `146d83d2…`, dibuktikan pada asOf yang sama).
- Tabel `daily` (62 baris) & `activities` (31 baris): sidik isi **identik sebelum/sesudah** regenerasi; integritas basis data ok. Fetch baca-saja helper tetap terjadi seperti gelombang sebelumnya (+29 baris `raw/index.jsonl`, tanpa mengubah nilai tabel).
- Produksi terverifikasi tidak berubah: `history.db` a21dc6c0…, `snapshot.json` 29bf972f….
- Pindai berkas berubah & berkas hasil: **0 emoji, 0 pola kredensial**.

Angka kunci sebelum -> sesudah:
- Bahan konteks per pertanyaan chat: **±11.129 -> 7.461 token** (skenario paling mungkin audit; hemat ±33%).
- Metrik tertelusur di indeks harian: **5 -> 8 ukuran** (tambah langkah, Body Battery maks, respirasi tidur) untuk 62 hari.
- Aktivitas yang bisa dibicarakan chat dari indeks: **31 tersimpan + 1 terbaru dari snapshot** (tenis 1 Des 246 menit, sebelumnya hilang dari indeks karena belum tersimpan di DB).
- Pola antarhari resmi: **0 -> 10 terbit** (7 ditahan terbuka).
- Pemeriksaan sesudah jawaban: **tidak ada -> pemeriksa deterministik + jejak 229–260 byte** (biaya ukur prototipe < 1 ms/jawaban).

## 7) Langkah pengujian manual untuk user

1. Sesudah agen utama memasang SPEC_UI_GELOMBANG5 di Space salinan: buka Diagnostik — jumlah tes pipeline menjadi 113, semua PASS; baris keadaan konteks chat menampilkan perkiraan 7.461 dari anggaran 8.000.
2. Tanya AI: "Berapa langkah saya 20 Oktober 2026?" — jawaban harus menyebut 9.286 tanpa perlu pencarian riwayat khusus, dan baris sumber di bawah jawaban menyatakan angka itu cocok.
3. Tanya AI: "Apakah hari olahraga berat memengaruhi HRV saya?" — jawaban harus mengutip pola dengan kata "pola yang berulang di datamu", jumlah 60 pasangan, dan contoh tanggal (24 Nov / 13 Okt / 3 Nov); tidak boleh ada bahasa sebab-akibat medis.
4. Tanya AI soal lab yang belum pernah dimasukkan (mis. "Berapa kolesterol saya?") — jawaban wajib "belum tercatat"; bila model mencoba menyebut angka, pemeriksa memblokir klausanya.
5. Periksa baris sumber terlipat di bawah jawaban: memuat blok sumber, jumlah angka diperiksa, dan hasil pemeriksaannya.

## 8) Risiko, batasan, dan keputusan yang perlu user tahu

- **Pengawatan Space belum dilakukan gelombang ini** (sesuai pola gelombang sebelumnya): konteks berkas baru, penegakan pemeriksa pada askAi, penyimpanan jejak, dan pencatatan waktu jawab menunggu integrasi UI berikutnya memakai SPEC_UI_GELOMBANG5. Sampai itu terpasang, chat di Space masih berjalan dengan cara lama.
- **Jalur promosi sync.py belum mengenal chat_context.json** (dirinci di SPEC Bagian 1): build menulisnya di folder kandidat dengan nama tetap; sebelum cron salinan diaktifkan, promosinya wajib disetarakan dengan snapshot. Salinan saat ini tanpa cron, jadi tidak ada dampak berjalan.
- **Batas pemeriksa versi 1 (dari rancangan audit, dinyatakan terbuka):** klaim tanpa angka tidak diperiksa; angka yang ditulis dengan kata ("lima jam") tidak tertangkap; klaim tanggal lama untuk langkah/Body Battery/respirasi tertelusur lewat indeks konteks chat (maks 120 hari) — lebih lama dari itu tetap lewat jembatan Lapisan 3.
- **Peta sitasi:** rincian lengkap (judul persis) hanya dimuat untuk paper "utama" tiap topik agar berkas tetap di dalam anggaran; paper pendukung disebut nomor pustakanya dan rincian lengkapnya ada di dokumen pustaka proyek. Lima item Tidak Terverifikasi tidak dimuat sama sekali.
- **Indeks konteks maks 120 hari:** riwayat lebih lama dari 120 hari memang sengaja tidak dimuat (pertanyaan tentangnya wajib lewat jembatan Lapisan 3, sesuai prinsip 3 lapis) — ini batas desain yang dinyatakan, bukan kehilangan data.
- **Satu-satunya tes yang tersentuh bersifat aditif:** tidak ada tes lama diubah/dilemahkan gelombang ini; T77–T80 tes baru semua.
