# Laporan Uji Coba 3 Perkakas Teratas — ruptures, pingouin, Playwright + axe-core

**Tanggal:** Rabu, 2 Desember 2026 (±13:16–13:45 WIB) · **Keputusan acuan:** D107-G · **Catatan:** Entri 42-G
**Sifat uji:** BAYANGAN (shadow) — tidak ada perubahan pada pipeline, snapshot, atau Space salinan. Produksi Garmin tidak disentuh (hash `history.db` produksi `47f35c72…` dan `snapshot.json` `72c1b52d…` identik di awal dan akhir ronde; hash salinan pun tidak berubah karena semua akses basis data bersifat baca-saja).
**Persetujuan:** user menyetujui uji coba 3 teratas hasil riset GitHub pada 2026-12-02 13:15 WIB ("Uji coba 3 teratas sesuai urutan itu"), mengacu dokumen `RISET_SKILL_TOOLS_GITHUB_2026-12-02.md`.
**Berkas bukti:** skrip uji `docs/research/uji_coba_3_teratas_analisis.py` (dapat dijalankan ulang, semua angka dihitung kode) dan keluaran mentahnya `docs/research/uji_coba_3_teratas_hasil.json`.

---

## 0. Yang terpasang

Semua dipasang ke lingkungan Python terisolasi baru `~/workspace/tools/trial-venv/` (pip, Python 3.12.3), tidak menyentuh lingkungan proyek mana pun:

| Perkakas | Versi terpasang | Keterangan |
|---|---|---|
| ruptures | 1.1.10 | deteksi titik perubahan (pustaka Python resmi di PyPI) |
| pingouin | 0.7.0 | statistik (korelasi + selang kepercayaan + koreksi uji berganda) |
| Playwright (Python) | 1.65.3 | kendali peramban untuk tangkapan layar & uji klik |
| Chromium untuk Playwright | Headless Shell 159.0.8154.6 (resmi, dari cdn.playwright.dev) | lihat catatan unduhan di bawah |
| axe-core | 4.10.2 | berkas JS resmi Deque dari CDN jsdelivr, disimpan di `~/workspace/tools/axe/axe.min.js` |

Dependensi kunci yang ikut terpasang: numpy 2.5.5, pandas 3.1.2, scipy 1.18.1, scikit-learn 1.9.1, statsmodels 0.15.0.

**Catatan unduhan Chromium (jujur):** pengunduh bawaan Playwright gagal 5 kali berturut-turut (koneksi ke CDN ditutup server di tengah unduhan ±199 MB). Biner yang sama akhirnya berhasil diambil dengan `curl` mode lanjut-unduh (resume) dari alamat CDN resmi yang sama, lalu ditempatkan pada tata letak cache Playwright. Peluncuran terverifikasi (lihat Bagian 3). Peramban sistem "Muse Browser" (`/opt/meta-chromium/chrome`) TIDAK bisa dipakai Playwright: ia menolak start dengan pesan kebijakan "Hatch WebGL domain policy is required for browser startup".

---

## 1. ruptures — deteksi titik perubahan pada data salinan

**Maksud awam:** mencari tanggal-tanggal ketika pola harian berubah tingkat secara menetap — bukan naik-turun harian biasa, melainkan "sejak tanggal ini, keadaan barunya beda dan bertahan".

**Cara uji:** seri harian dari `history.db` salinan (63 hari, 1 Okt–2 Des 2026): langkah, detak jantung istirahat, HRV, durasi tidur, stres rata-rata, Body Battery tertinggi. Algoritma Pelt; konfigurasi utama model `l2` (pergeseran nilai rata-rata) dengan penalti 8 dan ukuran segmen minimum 5 hari, pada seri yang distandardkan. Sensitivitas diperiksa pada penalti 5 dan 12 (l2) plus pemeriksaan silang model `rbf` penalti 2 dan 3. (Penalti rbf 5/8/12 pada uji awal tidak menemukan titik apa pun di seri mana pun — terlalu konservatif untuk data harian seberisik ini; karena itu rbf diturunkan ke 2/3 sebagai pemeriksa silang.) HRV dan tidur masing-masing punya 2 hari kosong (1 Okt — hari perekaman pertama yang parsial; 13 Okt — malam tanpa rekaman tidur/HRV): titik kosong di tengah rentang diisi interpolasi lurus hanya untuk masukan deteksi; nilai tengah segmen selalu dihitung dari nilai tercatat asli.

### Hasil per seri

| Seri | Titik perubahan yang ditemukan | Nilai tengah segmen | Kokoh? |
|---|---|---|---|
| **Detak jantung istirahat** | sesudah **19 Nov 2026** (segmen baru mulai 20 Nov) — ditemukan di **semua 5 konfigurasi** | 52,5 → **48,0** kali/menit (50 hari → 13 hari) | **Ya — temuan terkuat ronde ini** |
| Body Battery tertinggi | sesudah **19 Nov 2026** — hanya model rbf (penalti 2 & 3), tidak di l2 | 64,5 → **84** poin (50 hari → 13 hari) | Sedang — tergantung model |
| Durasi tidur | sesudah **6 Okt 2026** — hanya konfigurasi longgar (l2 pen 5, rbf pen 2) | 3,0 jam (5 malam pertama) → 4,67 jam | Lemah — lihat tafsir |
| HRV | 6 Okt & 21 Okt — hanya rbf pen 2, hilang di semua konfigurasi lain | 87 → 71,5 → 86,5 (turun lalu naik lagi) | Tidak kokoh |
| Langkah | tidak ada di konfigurasi mana pun | — (satu segmen, nilai tengah 3.307) | — |
| Stres | tidak ada di konfigurasi mana pun | — (satu segmen, nilai tengah 27) | — |

### Tafsir awam

- **Detak istirahat turun tingkat mulai 20 November — nyata dan cocok dengan yang sudah kita ketahui.** Laporan wawasan sebelumnya mencatat detak istirahat "perlahan menurun" (nilai tengah bulanan Okt 52 → Nov 51, terendah 45 pada 27 Nov — tanggal itu memang berada di segmen baru). ruptures menunjukkan penurunan itu berbentuk pergeseran tingkat yang menetap sejak ±20 Nov, bukan sekadar tren garis miring. Segmen barunya masih pendek (13 hari), jadi statusnya "pergeseran terdeteksi, lanjutkan pantau", bukan vonis permanen.
- **Body Battery tertinggi ikut melonjak sejak tanggal yang sama (64,5 → 84)** — arahnya sejalan dengan detak istirahat yang turun (keduanya tanda pemulihan membaik), jadi dua temuan ini saling menguatkan. Tetapi karena hanya model rbf yang menemukannya, kekuatannya dinilai sedang.
- **Titik tidur sesudah 6 Oktober hampir pasti artefak awal perekaman**, bukan perubahan perilaku: segmen pertamanya hanya 5 malam (2–6 Okt) tepat di awal masa perekaman (1 Okt parsial, data tidur baru mulai 2 Okt), dan titiknya hilang begitu penalti diketatkan. Ini contoh bagus mengapa keluaran ruptures tidak boleh ditelan mentah.
- **HRV tidak punya pergeseran menetap** — titik yang muncul polanya turun-lalu-naik (celupan pertengahan Oktober yang pulih lagi) dan hilang di konfigurasi lebih ketat. Langkah dan stres juga bersih: variasinya murni harian (mis. hari tenis), tidak ada tingkat baru yang menetap. Ini konsisten dengan pengetahuan proyek bahwa fluktuasi harian user memang besar.
- Pola tenis Selasa tidak muncul sebagai titik perubahan — masuk akal: itu pola mingguan berulang, bukan pergeseran tingkat permanen; ruptures memang bukan alat untuk pola musiman mingguan.

### Nilai akhir ruptures: **BERGUNA — layak adopsi sebagai alat uji berkala**

Satu temuan kokoh + satu pendamping sedang yang tanggalnya sama dan masuk akal bersama, dari alat yang berjalan luring dalam hitungan detik. Syarat pakai yang diusulkan: hanya titik yang bertahan di ≥3 konfigurasi penalti/model yang boleh dilaporkan agen AI Engineer & Insight sebagai kandidat pergeseran; titik konfigurasi-longgar di 7 hari pertama data otomatis dicurigai artefak. Integrasi ke siklus analisis pasca-sinkron = **usulan Perlu Keputusan** (Bagian 4).

---

## 2. pingouin — hitung ulang 3 pola terbit

**Maksud awam:** tiga pola yang sudah diterbitkan aplikasi diperiksa ulang dengan statistik yang lebih ketat: selain kekuatan hubungan, kini ada *selang kepercayaan* (rentang nilai yang masuk akal untuk kekuatan sebenarnya) dan *koreksi uji berganda* (karena tiga pola diuji sekaligus, ambang buktinya diperketat agar tidak ada yang lolos karena kebetulan). Pasangan data direkonstruksi persis seperti kode proyek menghitungnya dulu (definisi dari `penghubung_kejadian.py` untuk pola a & c; dari `wawasan_pertama_analisis.py` untuk pola b). Jumlah pasangan kini 61 (dulu 60) karena data bertambah satu hari (2 Des) sejak pola diterbitkan — perbedaan angka kecil dari sebab ini wajar dan dijelaskan per pola.

| Pola | Klaim terbit | Hasil hitung ulang (pingouin) | Putusan |
|---|---|---|---|
| **(a) Hari olahraga berat → HRV malam berikut lebih rendah** | hubungan −0,72 · n=60 · nilai tengah 61,5 vs 87,0 | **−0,73** · n=61 · selang kepercayaan 95%: **−0,83 s.d. −0,58** · nilai-p 2,7×10⁻¹¹ · sesudah koreksi FDR 4,0×10⁻¹¹ · nilai tengah kelompok berat 60,0 vs tanpa olahraga 87,0 | **BERTAHAN** |
| **(b) Napas tidur lebih cepat → HRV malam yang sama lebih rendah** | hubungan −0,80 · n=60 | **−0,81** · n=61 · selang kepercayaan 95%: **−0,88 s.d. −0,70** · nilai-p 3,0×10⁻¹⁵ · sesudah FDR 9,1×10⁻¹⁵ | **BERTAHAN — pola terkuat** |
| **(c) Malam tidur lebih panjang → Body Battery tertinggi esok lebih tinggi** | hubungan +0,63 · nilai tengah 63 vs 82 | **+0,65** · n=61 · selang kepercayaan 95%: **+0,48 s.d. +0,77** · nilai-p 1,5×10⁻⁸ · sesudah FDR 1,5×10⁻⁸ · nilai tengah 63 vs 82 (persis sama) | **BERTAHAN** |

Catatan per pola:

- (a) Nilai tengah kelompok "olahraga berat" bergeser 61,5 → 60,0 karena satu pasangan hari baru masuk; itu perubahan data, bukan kesalahan hitung lama. Selang kepercayaannya yang terlebar dari ketiganya: arah dan keberadaan hubungannya pasti, besar persisnya masih punya rentang.
- (b) Selang kepercayaan tersempit dan nilai-p terkecil — klaim terbit −0,80 terkonfirmasi hampir persis (−0,81).
- (c) Nilai tengah kelompok persis sama dengan terbit (63 vs 82); kekuatan naik sedikit (+0,63 → +0,65).

### Nilai akhir pingouin: **LAYAK ADOPSI sebagai pemeriksa baku pola terbit**

Ketiga klaim terbit lolos pemeriksaan yang lebih ketat tanpa satu pun perlu ditulis ulang — ini bukti balik yang menguatkan mutu penghubung kejadian & laporan wawasan proyek. Nilai tambahnya nyata: selang kepercayaan memberi tahu pembaca seberapa pasti besar hubungan (bukan hanya "ada hubungan"), dan koreksi FDR menjaga kejujuran saat banyak pola diuji sekaligus. Usulan: jadikan hitung-ulang pingouin langkah cek wajib sebelum pola baru diterbitkan agen AI Engineer & Insight — **usulan Perlu Keputusan** (Bagian 4).

---

## 3. Playwright + axe-core — garis dasar visual Space salinan

### Rantai alatnya sendiri: TERBUKTI jalan

- Playwright 1.65.3 meluncurkan Chromium resmi (Headless Shell 159.0.8154.6) dan membuka halaman uji dengan benar.
- axe-core 4.10.2 terinjeksi dan memindai halaman uji yang sengaja ditanami pelanggaran: ditemukan **button-name (kritis)**, **image-alt (kritis)**, **label (kritis)**, **color-contrast (serius)**, **html-has-lang (serius)**, **landmark-one-main (sedang)**, **region (sedang)**; 12 aturan lulus. Pemindainya bekerja persis sebagaimana mestinya.

### Hambatannya persis (garis dasar 5 tab TIDAK dibuat ronde ini)

Space salinan `gayuh-biolab-graph` **tidak disajikan lewat alamat HTTP apa pun di mesin ini**: tidak ada port TCP yang terbuka, dan runtime Space berjalan di saluran internal platform. Seluruh data Space dimuat lewat panggilan tindakan server (`api.getDashboard`, `api.getDiagnostics`, dst. dari `server/src/actions.ts`) yang hanya dilayani runtime platform itu. Bukti empiris: klien terbangunnya (`client/dist`) disajikan sendiri lewat server statis lokal lalu dibuka dengan Playwright — halaman hanya menampilkan **"Data belum bisa dimuat"** karena panggilan datanya (POST) tidak ada yang melayani (kesalahan 501 dari server statis tercatat di konsol). Tangkapan layar bukti disimpan sebagai `docs/qa-baseline-2026-12-02/BUKTI-HAMBATAN-klien-statis-tanpa-server.png` — berkas itu bukti hambatan, **bukan** garis dasar.

Jalur QA yang selama ini mapan di proyek (tangkapan audit platform di `~/workspace/ts-spaces/gayuh-biolab-graph/audits/`) hanya terpicu oleh alur pembangunan artefak lewat agen pembangun — tidak bisa dipanggil dari lingkungan uji umum ini, dan menjalankan pembangunan ulang hanya demi tangkapan layar akan mengubah Space (di luar sifat bayangan ronde ini). Rekaman visual terdekat yang sudah ada: audit platform terakhir **2026-12-02T05:45Z** (sesudah pemasangan animasi gradien) berisi tangkapan desktop + HP tampilan awal Dashboard saja — bukan 5 tab, tanpa navigasi tab, dan bukan hasil Playwright/axe.

Akibatnya, dengan jujur: **belum ada garis dasar visual 5 tab dan belum ada pindai axe-core atas halaman Space yang sesungguhnya pada ronde ini.** Yang siap adalah perkakasnya; yang belum ada adalah jalur penyajiannya.

### Nilai akhir Playwright + axe-core: **PERKAKAS TERBUKTI, MENUNGGU JALUR AKSES**

Layak adopsi begitu ada jalur penyajian yang sah untuk QA: (i) garis dasar dibuat lewat agen pembangun artefak (yang memang punya akses tangkapan platform) dengan Playwright + axe-core yang sama, atau (ii) platform menyediakan alamat pratinjau lokal Space untuk QA. Keduanya **usulan Perlu Keputusan** (Bagian 4). Tidak ada temuan aksesibilitas baru maupun lama yang bisa dilaporkan dari ronde ini — kontras ≥4,5:1 yang sudah terbukti terhitung (AG55) tetap menjadi bukti aksesibilitas Space yang berlaku; axe belum pernah menyentuh halaman aslinya.

---

## 4. Usulan langkah berikut (semua Perlu Keputusan — tidak dikerjakan ronde ini)

1. **ruptures masuk siklus agen AI Engineer & Insight** sebagai pemindai kandidat pergeseran sesudah sinkron manual, dengan aturan kokoh ≥3 konfigurasi + kecurigaan artefak 7 hari pertama. Temuan pertamanya untuk ditindaklanjuti agen: pergeseran detak istirahat & Body Battery sejak ±20 Nov 2026.
2. **pingouin menjadi pemeriksa wajib pola terbit**: pola baru hanya terbit bila selang kepercayaan 95%-nya tidak menyentuh 0 dan lolos koreksi FDR dalam kelompok uji sik
...[truncated 1471 chars]