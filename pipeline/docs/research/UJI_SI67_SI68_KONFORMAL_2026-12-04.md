# Uji SI-67 + SI-68 — Pengukuran Konformal (jaminan cakupan prediksi) Bayangan

- **Tanggal jalan:** 2026-12-04 (perintah user 2026-12-04 11:38 WIB: tahap LANGSUNG SI-67 + tahap bayangan LANGSUNG SI-68)
- **Penanggung jawab:** Computation (agen perhitungan) + Verification Gate (agen gerbang verifikasi) — Gayuh BioLab Graph (SALINAN; produksi tidak disentuh)
- **Pelaksana teknis:** subagen pelaksana atas nama kedua agen pemilik, di bawah piagamnya; didelegasikan oleh Muse (koordinator/Orchestrator)
- **Modul:** `konformal_geser_bayangan.py` (baru; tidak ada modul pipeline yang diubah)
- **Substrat:** `docs/learning/KONFORMAL_KERAGAMAN_BAYANGAN.json` (SI-67) + `docs/learning/KONFORMAL_GESER_BAYANGAN.json` (SI-68)
- **Sifat:** bayangan/pengukuran saja. Prosedur kalibrasi resmi TIDAK berubah, ambang tidak berubah, snapshot tidak diterbitkan ulang. Pemakaian hasil ukur untuk mengubah prosedur resmi tetap wilayah tahap pakai SI-44 (keputusan user).

## 1. Konteks dalam bahasa awam

Lapisan "konformal" (cara membungkus skor dengan jaminan cakupan) proyek sudah ada sejak SI-44: skor ketidakwajaran radar tiap hari — angka yang dihitung kode proyek sendiri dari sinyal radar (detak istirahat naik, HRV (variabilitas detak jantung) turun, napas naik, jam nadir (titik detak terendah malam) bergeser, oksigen darah rendah) — dibandingkan dengan hari-hari pembanding (disebut set kalibrasi). Dari set itu dihitung satu batas atas (disebut kuantil konformal): bila hari-hari dapat dipertukarkan, sekitar 90% hari baru seharusnya berskor di bawah batas itu. Hari yang skornya di bawah batas disebut "tertutup"; fraksi hari tertutup yang benar-benar teramati disebut cakupan empiris. Target nominal pengukuran ini 90%.

SI-44 memberi jaminan laju alarm palsu atas peringatan, tetapi dua pertanyaan prosedur belum pernah diukur pada data proyek sendiri:

- **SI-67** (dari temuan riset [C13]: pada data langka, cakupan lebih ditentukan keragaman set kalibrasi daripada jumlahnya): apakah memilih 20 hari kalibrasi yang paling beragam jenisnya memberi cakupan yang lebih tepat daripada 20 hari terakhir apa adanya?
- **SI-68** (dari [C11][C12]): janji cakupan konformal batal bila distribusi bergeser — apakah varian yang dibobot kemiripan hari, atau yang memakai jendela pendek terbaru saja, mempertahankan cakupan lebih baik pada jendela-jendela bergeser?

**Garis merah SI-68 terpenuhi:** skor yang dibungkus kerangka ini hanya berasal dari baseline deskriptif deterministik proyek sendiri — fungsi skor yang sama persis dengan substrat SI-44 (`konformal_radar.kumpulkan_skor`). Tidak ada skor sisa ramalan model apa pun.

## 2. Metode (semua kriteria dinyatakan di kode SEBELUM jalan)

**Data.** Seluruh 65 hari di `history.db` salinan, 2026-10-01 s.d. 2026-12-04; 64 hari berskor (2026-10-01 tanpa skor — tidak ada komponen terukur). Distribusi jenis hari atas 64 hari berskor: hari kerja 46, akhir pekan 18; hari latihan 29, hari istirahat 35; malam lengkap 63, malam tidak lengkap 1.

**Jenis hari** (definisi proyek, dinyatakan sebelum jalan): kerja = Senin–Jumat (pola `completeness.py`/`wave1_features.py` proyek); latihan = ada aktivitas tercatat pada tanggal itu sendiri; malam lengkap = `status_malam` pada tabel kelengkapan bernilai LENGKAP. Kombinasi ketiganya = 8 kombo jenis hari.

**Kuantil konformal tak berbobot:** skor kalibrasi diurutkan naik; batas = skor ke-k dengan k = ceil((n+1) × 0,90); tertutup = skor evaluasi ≤ batas.

### SI-67 — asal-bergulir, set tetap 20

Hari evaluasi: setiap hari berskor dengan ≥ 20 hari berskor sebelumnya → **44 hari, 2026-10-22 s.d. 2026-12-04**. Set kalibrasi selalu 20 hari dari hari-hari sebelumnya saja, dipilih tiga cara:

- **(a) Kronologis:** 20 hari terakhir sebelum hari evaluasi.
- **(b) Beragam:** pemilihan rakus (greedy — ambil satu per satu yang paling menguntungkan saat itu juga): selama ada kombo jenis hari di kumpulan calon yang belum terwakili di pilihan, ambil dari kombo itu (pilihan pertama dari kombo paling langka; berikutnya yang skornya paling jauh dari skor yang sudah terpilih); sesudah semua kombo terwakili, sisa slot diisi titik-terjauh atas skor. Seri dipatahkan tanggal paling awal; deterministik.
- **(c) Acak:** undian berbenih 20261204, 500 pengulangan per hari evaluasi (syarat perintah ≥ 200); dilaporkan rata-ratanya.

**Kriteria vonis SI-67 (tertulis di kode sebelum jalan):** cara beragam dinyatakan LEBIH BAIK hanya bila |cakupan − 90%|-nya lebih kecil dari kronologis dengan selisih ≥ 2,0 poin persen; selain itu vonisnya "tidak terbukti lebih baik". Keduanya hasil sah.

### SI-68 — tiga varian, jendela dinyatakan sebelum jalan

Hari evaluasi asal-bergulir: hari berskor dengan ≥ 14 hari berskor sebelumnya (lantai yang sama dengan varian berurutan SI-44) → **50 hari, 2026-10-16 s.d. 2026-12-04**; ketiga varian dinilai pada himpunan hari yang sama persis.

- **(i) Dasar:** semua hari sebelumnya, tanpa bobot.
- **(ii) Bobot kemiripan:** semua hari sebelumnya, dibobot kemiripan kovariat + peluruhan kebaruan: w = ((1 + jumlah dimensi jenis yang cocok) / 4) × 0,97^(umur hari). Kuantil terbobot: batas = skor terkecil yang bobot kumulatifnya mencapai 0,90 × (total bobot + bobot uji 1,0); tak tercapai → batas tak hingga (hari selalu tertutup). Catatan kejujuran: ini operasionalisasi pembobotan kemiripan sesuai rumusan tahap bayangan — bukan implementasi harfiah jarak optimal transport [C11].
- **(iii) Jendela pendek:** 14 hari terakhir saja, tanpa bobot.

**Jendela pergeseran (dinyatakan sebelum jalan):** blok bulan Oktober/November/Desember atas evaluasi bergulir, dan evaluasi lintas-rezim: hari Desember (4 hari berskor) dinilai dengan set kalibrasi beku Oktober+November saja (60 hari berskor, 2026-10-02 s.d. 2026-11-30; varian jendela pendek memakai 14 hari terakhir set beku itu, 2026-11-17 s.d. 2026-11-30). Tidak ada jaminan cakupan yang dijanjikan di luar yang terukur pada jendela-jendela ini.

## 3. Hasil SI-67

| Cara memilih 20 hari kalibrasi | Tertutup | Cakupan empiris | Kuantil (batas) rata-rata | Kombo jenis terwakili (rata-rata) |
|---|---|---|---|---|
| Kronologis (20 hari terakhir) | 40 dari 44 | **90,91%** | 2,81 | 4,25 dari 8 |
| Beragam (rakus jenis + sebaran skor) | 43 dari 44 | **97,73%** | 4,07 | 5,00 dari 8 |
| Acak (rata-rata 500 undian/hari) | — (rata-rata) | **94,59%** | 3,53 | — |

Hari yang tidak tertutup — kronologis: 2026-11-19, 2026-11-25, 2026-11-28, 2026-12-02. Beragam: hanya 2026-12-02 (skor 4,38 — hari paling tidak wajar pada periode ini; status radar pantau).

**Cakupan per jenis hari evaluasi:**

| Jenis hari evaluasi | n | Kronologis | Beragam | Acak (rata-rata) |
|---|---|---|---|---|
| Hari kerja | 32 | 90,62% (29/32) | 96,88% (31/32) | 93,79% |
| Akhir pekan | 12 | 91,67% (11/12) | 100% (12/12) | 96,72% |
| Hari latihan | 18 | 100% (18/18) | 100% (18/18) | 99,33% |
| Hari istirahat | 26 | 84,62% (22/26) | 96,15% (25/26) | 91,30% |
| Malam lengkap | 44 | 90,91% (40/44) | 97,73% (43/44) | 94,59% |
| Malam tidak lengkap | 0 | tidak teruji | tidak teruji | tidak teruji |

**Vonis SI-67: TIDAK TERBUKTI LEBIH BAIK.** Jarak ke target 90%: kronologis 0,91 poin; beragam 7,73 poin; selisih −6,82 poin (syarat: ≥ +2,0). Cara beragam memang benar-benar lebih beragam (5,00 vs 4,25 kombo terwakili) dan memang melewatkan lebih sedikit hari — tetapi justru karena itu batasnya jauh lebih lebar (kuantil rata-rata 4,07 vs 2,81), sehingga cakupannya melesat ke 97,73%: terlalu longgar, bukan lebih tepat. Pada data proyek, target 90% adalah soal ketepatan kalibrasi, bukan soal menutup sebanyak mungkin hari; set kronologis — yang diuntungkan kebaruan datanya — mendarat paling dekat ke target. Undian acak (94,59%, di antara keduanya) menunjukkan hasil kronologis bukan sekadar keberuntungan satu undian, sekaligus bahwa pemilihan masa lalu cara apa pun cenderung konservatif pada data ini. Temuan [C13] (keragaman menentukan cakupan) terbukti arahnya di sini — keragaman memang menggerakkan cakupan dengan kuat — tetapi arah geraknya pada data user adalah menjauhi target, bukan mendekati.

## 4. Hasil SI-68

**Evaluasi asal-bergulir (50 hari) — keseluruhan:**

| Varian | Tertutup | Cakupan | Kuantil rata-rata |
|---|---|---|---|
| (i) Dasar (semua hari sebelumnya) | 48 dari 50 | **96,00%** | 3,76 |
| (ii) Bobot kemiripan | 48 dari 50 | **96,00%** | 3,88 (atas 47 batas hingga; 3 batas tak hingga) |
| (iii) Jendela pendek (14 hari) | 47 dari 50 | **94,00%** | 3,19 |

**Per blok bulan (evaluasi bergulir yang sama, dikelompokkan menurut bulan hari evaluasi):**

| Blok | n | Dasar | Bobot kemiripan | Jendela pendek |
|---|---|---|---|---|
| Oktober (mulai 2026-10-16) | 16 | 100% (16/16), batas 4,26 | 100% (16/16), batas 4,67* | 100% (16/16), batas 4,31 |
| November | 30 | 96,67% (29/30), batas 3,55 | 96,67% (29/30), batas 3,56 | 93,33% (28/30), batas 2,49 |
| Desember | 4 | 75% (3/4), batas 3,38 | 75% (3/4), batas 3,77 | 75% (3/4), batas 3,94 |

\* Rata-rata atas 13 batas hingga; 3 batas tak hingga (hari evaluasi awal Oktober, saat total bobot pool masih < 9× bobot uji sehingga massa 90% tak tercapai — perilaku konservatif yang benar dari rumus terbobot, tercatat terbuka di substrat).

Hari tidak tertutup pada evaluasi bergulir — dasar & bobot kemiripan: 2026-11-25 dan 2026-12-02. Jendela pendek: ketiganya, ditambah 2026-11-19.

**Evaluasi lintas-rezim (kalibrasi beku Oktober+November, 60 hari; evaluasi 4 hari Desember):**

| Varian | Tertutup | Cakupan | Batas |
|---|---|---|---|
| (i) Dasar | 3 dari 4 | **75%** | 3,281 (tetap) |
| (ii) Bobot kemiripan | 3 dari 4 | **75%** | rata-rata 3,49 (3,47–3,50 per hari) |
| (iii) Jendela pendek (17–30 Nov) | 3 dari 4 | **75%** | 3,500 (tetap) |

Satu-satunya hari Desember yang tidak tertutup di semua varian dan semua jendela adalah **2026-12-02** (skor 4,38 terhadap batas ±3,3–3,9).

**Bacaan SI-68 (tanpa vonis menang/kalah — memang tidak dijanjikan):** pada jendela-jendela bergeser yang terukur, tidak ada varian yang memegang tepat 90%: awal periode terlalu konservatif (100% di Oktober), lalu jatuh ke 75% di Desember karena satu hari ekstrem dari hanya empat hari. Pembobotan kemiripan **tidak mengubah satu pun keputusan tertutup/tidak** dibanding varian dasar pada jendela mana pun — batasnya bergeser sedikit (November 3,56 vs 3,55; lintas-rezim 3,49 vs 3,28), cakupannya identik; pada data sebesar ini pembobotan belum memberi perbedaan terukur. Jendela pendek adalah yang paling dekat ke target pada November (93,33%) dan keseluruhan bergulir (94,00%), dengan harga satu hari tambahan yang terlewat (2026-11-19). Dilaporkan apa adanya; jaminan di luar angka-angka terukur ini tidak dijanjikan.

## 5. Keterbatasan (dinyatakan terbuka)

1. **n kecil.** 64 hari berskor; 44 hari evaluasi SI-67 dan 50 hari SI-68. Satu hari evaluasi SI-67 bernilai 2,27 poin persen — ambang vonis 2,0 poin lebih halus daripada butir data terkecil, jadi vonis dibaca dengan kehati-hatian itu (dalam ronde ini selisihnya −6,82 poin, jauh dari wilayah abu-abu).
2. **Desember hanya 4 hari** — satu hari = 25 poin persen; angka 75% di blok Desember dan lintas-rezim adalah petunjuk kasar, bukan bukti.
3. **Dimensi malam tidak lengkap nyaris kosong:** hanya 1 hari berskor (2026-10-13) dan 0 hari evaluasi — keragaman maupun cakupan untuk jenis malam tidak lengkap tidak teruji sama sekali pada data ini.
4. **Hari evaluasi tidak saling bebas:** evaluasi asal-bergulir memakai pool yang tumpang-tindih antar-hari, jadi cakupan empiris adalah ringkasan deskriptif atas riwayat ini, bukan taksiran atas sampel bebas.
5. **2026-12-04 adalah hari berjalan** (belum final saat pengukuran) dan ikut sebagai hari evaluasi terakhir di kedua usulan.
6. **Skor dihitung ulang dari basis data saat modul dijalankan** dengan fungsi SI-44 yang sama; skor 2026-12-02 terbaca 4,38 kini, berbeda dari 5,26 pada substrat SI-44 beku, karena baseline turunan di basis data telah disegarkan oleh sinkron sesudah SI-44 terbit. Perbandingan antar-cara dan antar-varian di dalam dokumen ini konsisten (satu himpunan skor yang sama untuk semua).
7. **Bobot kemiripan adalah operasionalisasi sederhana** (kesamaan 3 dimensi jenis hari + peluruhan 0,97/hari, bobot uji 1,0) sesuai rumusan tahap bayangan — bukan jarak optimal transport harfiah [C11]; hasil negatifnya (tidak ada perbedaan terukur) berlaku untuk operasionalisasi ini pada data ini.

## 6. Kesimpulan per usulan

- **SI-67 — vonis: tidak terbukti lebih baik.** Pemilihan set kalibrasi beragam menaikkan cakupan ke 97,73% (jarak 7,73 poin dari target) melawan kronologis 90,91% (jarak 0,91 poin); kriteria yang dinyatakan sebelum jalan tidak terpenuhi. Prosedur resmi tidak berubah; bila suatu saat tahap pakai SI-44 dibuka, bukti ronde ini mendukung mempertahankan set kronologis/ekspansif berjalan.
- **SI-68 — pengukuran selesai, tanpa janji jaminan.** Ketiga varian konservatif di awal periode (96–100%) dan sama-sama jatuh ke 75% pada 4 hari Desember; pembobotan kemiripan belum memberi perbedaan terukur apa pun; jendela pendek sedikit lebih dekat ke target pada November dan keseluruhan, dengan satu hari terlewat tambahan. Tidak ada varian yang dinyatakan tahan-geser pada data ini — yang terukur hanyalah bahwa pergeseran rezim sekecil pergantian bulan sudah menggerakkan cakupan ±15–25 poin pada n sekecil ini.
