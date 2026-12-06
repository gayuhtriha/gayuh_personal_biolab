MSG-GBG-20261204-027
DARI: verification-gate (agen gerbang verifikasi) + diagnostics-supervisor (agen pengawas diagnostik)
KE: user (lewat laporan agen induk), computation (agen perhitungan)
JENIS: DECISION_NEEDED — usulan perubahan kontrak tes T136(e); MENYUSUN USULAN saja, tidak ada penerapan
TOPIK: Usulan perbaikan tes T136 sub-cek (e) ("Kalibrasi konformal radar"): di dalam gerbang, bandingkan blok radar snapshot KANDIDAT yang akan terbit terhadap hitungan segar (bukan terbitan sebelumnya), dan pindahkan perbandingan lintas-sinkron yang sekarang menjadi catatan informatif bukan-FAIL di catatan gerbang — supaya bunyi berulang setiap Garmin merevisi riwayat berhenti, tanpa membuang sinyal revisinya. T129(a) secara eksplisit DI LUAR ruang lingkup (objeknya memang snapshot tersimpan; bunyi #68 adalah gema satu kali pelanggaran lama #67 yang akarnya sudah diperbaiki permanen D158-G dan terbukti sembuh: snapshot #68 bersih 0 pelanggaran, konteks 7.983 token).
PRIORITAS: normal
BUKTI: docs/research/CEK_GERBANG68_2026-12-04.md (diagnosis #68); tests_pipeline.py test_t136 (membaca snapshot.json dari folder berkas tes sendiri = rumah kode; hitung segar compute_block atas conn kandidat + generatedForDate snapshot lama); sync.py urutan fase (Fase 2 bangun kandidat STAGING/snapshot.candidate.json → Fase 3 tes subprocess env GARMIN_HOME=STAGING → perakitan gerbang dari payload → Fase 4 cek BLOKIR atas kandidat → decide_and_promote: inject hanya pipelineTests.syncLog, os.replace kandidat→snapshot.json); build_snapshot.py (blok radarAnomali dihitung compute_block yang sama pada lintasan kedua); DECISIONS.md D144-G (kabel rumah kode T123/T128/T129 disengaja, asersi tidak berubah) & D154-G (T136 lahir, tahap ukur SI-44); sync_status.json #68 (oldRecordChanges: 2026-11-20; peringatan S07 tidak menembak karena ambangnya >3 record).
TINDAK LANJUT: user memutuskan — setujui Rancangan A / setujui dengan perubahan / tolak (status quo). Bila disetujui: ronde penerapan oleh Computation + Verification Gate (cadangan, pembuktian mutasi, suite penuh, pencatatan keputusan di ronde yang sama, pola D145-G).
BATAS TANGGAPAN: keputusan user; tidak ada pekerjaan penerapan yang berjalan sebelum itu

# Usulan Perbaikan Tes T136(e) — Perbandingan Blok Radar di Dalam Gerbang

Permintaan user 2026-12-04 14:01 WIB, menyambung diagnosis peringatan gerbang sinkron #68. **Pemilik:** Verification Gate (agen gerbang verifikasi), **pendukung:** Diagnostics Supervisor (agen pengawas diagnostik). **Pelaksana penyusunan:** pelaksana teknis atas nama kedua pemilik. **Delegasi:** user → Muse agen induk (koordinator akhir) → Verification Gate + Diagnostics Supervisor → pelaksana. Wilayah: salinan `garmin_base_graph` — produksi tidak disentuh. **Dokumen ini hanya menyusun usulan. Tidak ada perubahan tes/kode/kontrak yang diterapkan.**

Istilah singkat: *gerbang* = pemeriksaan otomatis di dalam sinkron sebelum snapshot baru boleh terbit; *snapshot kandidat* = snapshot baru yang dibangun di area persiapan (staging) dan baru dipromosikan menjadi terbitan sesudah gerbang memutuskan; *blok radar* = blok `radarAnomali` di snapshot (hasil modul radar anomali); *hitung segar* = menjalankan ulang fungsi hitung radar `compute_block` saat itu juga atas basis data yang sedang diuji.

---

## 1. Mekanisme sekarang, persisnya (dari kode)

### 1.1 Urutan fase sinkron (sync.py)

1. Semua fase awal berjalan di area staging dengan basis data **kandidat** (salinan basis data yang memuat data run ini).
2. **Fase 2 — bangun snapshot kandidat:** `build_snapshot.py` menulis `STAGING/snapshot.candidate.json` (jalur keluar diarahkan lewat variabel lingkungan `GARMIN_SNAPSHOT_OUT`). Blok radar di dalamnya dihitung oleh fungsi yang sama yang dipakai tes, `radar_anomali.compute_block`, pada lintasan kedua pembangunan.
3. **Fase 3 — tes:** `tests_pipeline.py` dijalankan sebagai proses terpisah dengan variabel lingkungan `GARMIN_HOME` menunjuk ke folder staging — jadi koneksi basis data yang diterima tes adalah basis data kandidat, dan config yang dibaca tes adalah config staging. Hasil tes ditulis ke berkas payload.
4. **Perakitan gerbang:** sync.py membaca payload; tes kelas peringatan yang tidak PASS masuk daftar peringatan; tes kelas blokir yang FAIL menahan terbitan.
5. **Fase 4 + promosi:** pemeriksaan blokir atas kandidat, lalu `decide_and_promote` menggabungkan suntikan (`inject`) ke kandidat dan mempromosikannya menjadi `snapshot.json` terbit. Suntikan itu **hanya** menyentuh blok `pipelineTests` (kunci `syncLog`) — terbukti dari kode `decide_and_promote` di sync.py; blok radar tidak disentuh promosi.

### 1.2 Apa yang dibaca T136(e) hari ini

Di `tests_pipeline.py`, fungsi `test_t136` membuka:

- `dasar = Path(__file__).resolve().parent` — folder berkas tes itu sendiri, yaitu **rumah kode**;
- `snap = json.loads((dasar / "snapshot.json"))` — snapshot **terbitan sebelumnya** (saat gerbang #68 berjalan, berkas ini masih snapshot #67, karena kandidat belum dipromosikan);
- hitung segar: `ra.compute_block(conn, cs2.read_config(), snap["generatedForDate"])` — atas basis data **kandidat** (#68) dan config staging, tetapi dengan tanggal target milik snapshot lama;
- sub-cek (e) menuntut kedua JSON **identik persis**.

Jadi di dalam gerbang, (e) selalu membandingkan *blok terbitan sinkron sebelumnya* melawan *hitungan atas data sinkron berjalan*. Keduanya memang berbeda isi setiap kali data berubah — dan berubahnya tidak harus besar: cukup satu hari riwayat direvisi Garmin atau baseline turunan disegarkan.

### 1.3 Kenapa dirancang begitu

Dua lapis jawaban, dibedakan dengan jujur:

- **Untuk T129, pembacaan rumah kode adalah rancangan yang disengaja** — ditetapkan keputusan D144-G (perbaikan kabel lingkungan hasil diagnosis insiden muat #63): di dalam gerbang, berkas pendamping tes dibaca dari terbitan sebelumnya di rumah kode karena pendamping run berjalan baru terbit sesudah gerbang; berkas kode dibaca dari rumah kode karena staging hanya berisi data. D144-G menegaskan **asersi tidak berubah** — yang diperbaiki hanya kabel lingkungannya.
- **Untuk T136, pola yang sama diwarisi, bukan diputuskan tersendiri.** T136 lahir belakangan (D154-G, tahap ukur SI-44 — kalibrasi konformal radar) dan membaca `snapshot.json` dari folder berkasnya sendiri mengikuti pola yang sudah ada. Maksud asersinya tertulis di docstring tes: *"blok radar terbit identik dengan hitung segar compute_block (lapisan ukur tidak mengubah perilaku radar)"* — yaitu membuktikan lapisan pengukuran konformal SI-44 tidak mengubah blok radar yang terbit. **Di luar gerbang** (mode live / suite keadaan), baris yang sama melakukan persis maksud itu: snapshot tersimpan terakhir dibandingkan dengan hitungan ulang atas basis data kini. **Di dalam gerbang**, karena fase berjalan di atas data staging sementara snapshot rumah kode masih terbitan sebelumnya, baris yang sama diam-diam berubah fungsi menjadi perbandingan lintas-sinkron. Perilaku sentinel itu *muncul* (emergent), tidak pernah diputuskan sebagai rancangan.

### 1.4 Nilai yang dijaga perilaku sekarang

1. **Mode live:** deteksi penyimpangan antara artefak terbit dan hitungan ulang atas basis data kini — menangkap perubahan basis data di luar jalur sinkron (mis. backfill manual) yang membuat terbitan basi.
2. **Mode gerbang (munculan):** setiap perbedaan antara terbitan terakhir dan hitungan atas data kini muncul ke permukaan dalam satu sinkron — termasuk bila penyebabnya cacat pembangunan sungguhan, bukan hanya revisi Garmin.
3. **Bukti bunyi nyata:** gerbang #68 — run itu mengubah riwayat **2026-11-20** (jam mulai/selesai tidur berubah, status kembali SEMENTARA, dari Garmin sendiri) dan menyegarkan baseline turunan, sehingga blok #67 wajar tidak identik dengan hitungan atas data #68. Fenomena yang sama terdokumentasi lebih dulu pada ronde SI-68 (konformal tahan-geser): skor radar 2 Des terbaca **5,26** pada substrat beku vs **4,38** sesudah baseline disegarkan sinkron berikutnya — fungsi skornya sama, datanya yang bergerak.

### 1.5 Pengecualian eksplisit: T129(a) di luar ruang lingkup

T129(a) (validasi kontrak snapshot tersimpan dalam tiga bentuk) **tidak** termasuk usulan ini. Objeknya memang snapshot tersimpan — itu rancangannya menurut D144-G. Bunyinya di #68 adalah gema satu kali pelanggaran lama pada snapshot #67 (konteks chat 8.012 token dari sebelum penegakan anggaran), yang akar penyebabnya sudah diperbaiki permanen oleh D158-G (penegakan anggaran konteks gagal-tertutup) dan **terbukti sembuh**: snapshot #68 divalidasi 0/0/0 pelanggaran dengan konteks 7.983 token, dan kelas ini diramalkan diam mulai gerbang #69. Mengubah T129 tidak menyelesaikan masalah apa pun yang masih hidup.

---

## 2. Rancangan perbaikan yang diusulkan — Rancangan A (direkomendasikan pemilik)

### 2.1 Sub-cek (e) menjadi dua mode, dinyatakan terbuka di labelnya

- **Mode gerbang** (baru): (e) membandingkan blok radar **snapshot kandidat** — artefak yang persis akan terbit — melawan hitung segar `compute_block` atas basis data kandidat, dengan config staging dan **tanggal target milik kandidat sendiri**. Label sub-cek mencetak modenya, mis. `(e) [mode gerbang: kandidat] blok radar kandidat identik dengan hitung segar`, supaya catatan gerbang tetap dapat ditafsirkan bertahun-tahun kemudian.
- **Mode live** (tidak berubah): tanpa penanda gerbang, (e) melakukan persis perilaku hari ini — snapshot tersimpan vs hitung segar. Cakupan deteksi penyimpangan pasca-terbit utuh.

### 2.2 Penanda mode yang eksplisit, bukan tebakan dari keberadaan berkas

sync.py Fase 3 menambahkan satu variabel lingkungan ke proses tes, mis. `GARMIN_GATE_KANDIDAT=<jalur berkas kandidat>` — satu baris, mengikuti preseden variabel pengarah yang sudah ada (`GARMIN_SNAPSHOT_OUT`, `GARMIN_SKIP_EMBEDDED_TESTS`). Tes memakai kandidat **hanya** bila penanda ini ada.

**Pengaman gagal-tertutup:** bila penanda ada, tes wajib memverifikasi identitas kandidat sebelum membandingkan — berkas ada, terbaca, dan `generatedForDate` kandidat sama dengan tanggal target yang dihitung atas basis data kandidat. Bila verifikasi gagal, sub-cek prasyarat **FAIL dengan bunyi jelas** — tidak pernah diam-diam beralih membaca snapshot tersimpan (peralihan diam adalah cara gagal terburuk: catatan gerbang akan mengklaim memeriksa kandidat padahal memeriksa yang lain).

**Rancangan B (ditolak):** mendeteksi mode gerbang dari keberadaan berkas `snapshot.candidate.json` di folder `GARMIN_HOME`, tanpa mengubah sync.py. Ditolak karena rapuh: berkas kandidat sisa (dari pemutaran ulang manual agen atau perkakas yang terhenti) di rumah kode dapat membalik makna tes pada mode live tanpa siapa pun menyadarinya. Penanda eksplisit tidak punya ambiguitas itu, dan biaya satu barisnya kecil.

### 2.3 Sinyal "riwayat direvisi Garmin" dipindahkan, bukan dibuang — sub-cek (f) informatif + saluran catatan gerbang

- Sub-cek baru **(f)** menghitung persis perbandingan lama: blok radar **terbitan sebelumnya** vs hitung segar atas data kandidat. Ketidakcocokan (f) **tidak pernah** membuat T136 FAIL — ia menghasilkan **catatan informatif** berisi ringkasan selisih yang terhitung: medan tingkat-atas mana yang berubah (status, skor z, jumlah sinyal) dan **tanggal-tanggal mana** di daftar riwayat 28 hari yang entri sinyalnya berbeda. (f) dibungkus pengaman: kegagalan hitung (f) sendiri hanya menghasilkan catatan generik, tidak pernah menjatuhkan tes.
- sync.py belajar menyalin medan `catatan` dari hasil tes payload ke `summary["catatan"]` di `sync_status.json` — saluran informatif baru di catatan gerbang resmi, **terpisah** dari daftar `peringatan`. Kontrak snapshot tidak berubah (medan ini hidup di sync_status, bukan di snapshot); panel Space tidak wajib berubah.
- Bunyi catatan untuk kasus #68 seandainya rancangan ini sudah berlaku: *"CATATAN T136(f): blok radar terbitan #67 berbeda dari hitung segar atas data kandidat #68 (status/z berubah; riwayat 28 hari berbeda pada tanggal-tanggal turunan 2026-11-20) — konsisten dengan revisi riwayat Garmin pada run ini."* (Tanggal persis yang bergerak dihitung dari selisih daftar riwayat saat runtime, bukan ditulis tangan.)
- **Hubungan dengan S07:** sync.py sudah punya peringatan lonjakan perubahan record tanggal tua (S07), tetapi ambangnya >3 record. Pada #68 hanya 1 record tua yang berubah (2026-11-20) — di bawah ambang — sehingga selisih blok radar adalah **satu-satunya** sinyal yang menangkap revisi itu. Saluran catatan mempertahankan persis sinyal sub-ambang ini.

### 2.4 Kenapa arah kandidat adalah arah yang benar (penilaian pemilik atas permintaan penugasan)

Maksud tertulis (e) adalah *"artefak yang terbit identik dengan hitungan independen"*. Di dalam gerbang, artefak yang akan terbit adalah kandidat — promosi sesudahnya terbukti tidak menyentuh blok radar (suntikan `decide_and_promote` hanya `pipelineTests.syncLog`). Perbandingan kandidat-vs-segar **bukan tautologi** (pengulangan kosong), karena:

1. Pembangunan dan tes adalah **proses dan koneksi terpisah**; blok radar kandidat dihitung pada lintasan kedua pembangunan dengan koneksinya sendiri.
2. Hitung segar saat gerbang berjalan di atas basis data kandidat **final** — sesudah fase finalitas kedua, yang berjalan *sesudah* pembangunan snapshot. Bila suatu saat fase sesudah-bangun mengubah masukan radar, (e) baru menangkapnya; (e) lama tidak.
3. **Cakupan justru bertambah satu:** lintasan pembangunan membungkus perhitungan blok-blok blueprint dengan penangkap pengecualian yang hanya mencetak peringatan (`WARN: radarAnomali unavailable`) dan melanjutkan. Bila perhitungan blok radar gagal diam-diam saat pembangunan, kandidat akan membawa blok kosong/basi — (e) hari ini tidak akan menyadarinya (ia memeriksa terbitan lama), sedangkan (e) baru FAIL. Kegagalan senyap semacam itu persis kelas insiden yang pernah mahal di proyek ini.

---

## 3. Analisis cakupan

### 3.1 Yang hilang / berubah

- Satu-satunya yang hilang: permukaan FAIL (kelas peringatan) untuk penyimpangan lintas-sinkron di dalam gerbang — diturunkan menjadi catatan informatif **dengan sengaja**, karena bunyi FAIL-nya terbukti selalu berarti "data berubah", bukan "ada yang rusak", pada setiap kejadian yang tercatat.
- Tidak berubah: sub-cek T136 (a)–(d); kelas tes T136 tetap "peringatan"; mode live (e); T129 seluruhnya; ambang, kalibrasi, skema, dan kontrak snapshot.

### 3.2 Risiko cara gagal baru & mitigasinya

| Risiko | Mitigasi di rancangan |
|---|---|
| Penanda gerbang bocor ke run live (disetel manual) → tes membandingkan kandidat basi | Pengaman identitas gagal-tertutup di 2.2: ketidakcocokan = FAIL prasyarat berbunyi jelas, tidak pernah beralih diam-diam |
| Saluran `catatan` disalahgunakan tes lain menjadi tempat buang derau | Konvensi tertulis di docstring: catatan hanya untuk fakta kelas revisi-data; usulan ini hanya memberi T136 akses; pemakaian lain perlu usulan sendiri |
| Bug pada hitung ringkasan selisih (f) menjatuhkan tes | (f) tidak pernah dapat membuat FAIL secara konstruksi; pengecualian di dalamnya ditangkap dan menjadi catatan generik |
| Mutasi blok radar saat promosi tidak terdeteksi tes mana pun di dalam gerbang | Celah sisa yang **sudah ada hari ini** dan tidak berubah oleh usulan ini (promosi terbukti hanya menyentuh `pipelineTests`; T129(b) menyimulasikan promosi untuk blok itu) — dinyatakan terbuka, di luar ruang lingkup |

### 3.3 Pembuktian pada data/run yang sudah ada (tanpa sinkron baru)

Rancangan ini dapat dibuktikan sekarang juga, pada artefak #68 yang tersimpan:

1. **Putar-ulang kontra-faktual #68:** snapshot #68 yang tersimpan *adalah* kandidat #68 sesudah promosi (suntikan promosi terbukti hanya menyentuh `pipelineTests`, jadi blok radarnya sama dengan blok kandidat). (e) baru atas masukan #68 = blok #68 vs hitung segar atas basis data kini → ronde diagnosis sudah membuktikan **identik persis** (diff rekursif tanpa satu selisih). Hasil yang diharapkan: PASS — yaitu, seandainya rancangan ini berlaku di #68, peringatan T136(e) tidak berbunyi.
2. **Kontrol negatif (e):** salinan kandidat dengan satu angka radar diubah tangan (mis. skor z digeser) → (e) baru wajib FAIL.
3. **Pembuktian sinyal (f):** berkas blok #67 sudah tertimpa promosi — batas jujurnya dinyatakan: pembuktian memakai mutasi sintetis atas salinan blok tersimpan (satu entri tanggal riwayat 28 hari diubah) → (f) wajib menghasilkan catatan yang **menyebut tanggal itu** dan T136 keseluruhan tetap PASS. Ditambah fakta historis: di gerbang #68 perhitungan-(f) (yaitu (e) lama) memang menembak — sinyalnya ada dan akan tertangkap sebagai catatan.
4. **Regresi mode live:** T136 dijalankan pada suite keadaan tanpa penanda → perilaku identik hari ini → PASS atas snapshot #68 tersimpan.
5. **Uji pengaman identitas:** penanda disetel tetapi `generatedForDate` kandidat sengaja disalahkan → prasyarat FAIL berbunyi jelas.
6. **Konfirmasi akhir:** gerbang sinkron manual berikutnya (#69) — harapan tercatat: T136 PASS; bila Garmin kembali merevisi riwayat, yang muncul adalah baris CATATAN di sync_status, bukan FAIL.

Upaya penerapan (bila disetujui): kecil–sedang — satu fungsi tes dirombak, satu baris variabel lingkungan + penyalinan `catatan` di sync.py, tes-tes pembuktian di atas; tanpa perubahan skema/config/ambang/kontrak snapshot.

---

## 4. Klasifikasi & batas

- **Kelas: DECISION_NEEDED (perlu keputusan user).** Usulan ini mengubah apa yang diasertikan T136(e) — itu perubahan **kontrak tes**, yang menurut aturan proyek hanya boleh terjadi lewat keputusan user tercatat (preseden: D145-G, revisi ekspektasi T80/T84/T121/T126 atas persetujuan user).
- **Tidak ada penerapan sebelum user menyetujui usulan ini.** Ronde ini berhenti pada penyusunan + pendaftaran usulan.
- **Rancangan C (status quo) dinyatakan utuh sebagai pilihan:** mempertahankan (e) apa adanya berarti menerima bunyi peringatan + satu ronde diagnosis setiap kali Garmin merevisi riwayat cukup besar — biaya nyatanya adalah ronde #68 itu sendiri (tangkapan layar user, diagnosis penuh tiga agen) untuk sesuatu yang terbukti bukan cacat, ditambah risiko kelelahan-peringatan (peringatan yang selalu berbunyi untuk hal wajar melatih semua pihak mengabaikan peringatan). Pemilik menilai biaya itu lebih besar daripada nilai FAIL-nya, karena sinyal informasinya tetap dipertahankan Rancangan A dalam bentuk catatan. Karena itu pemilik **merekomendasikan Rancangan A** — tetapi keputusan tetap milik user.
- Keputusan yang diminta: **setujui Rancangan A** / **setujui dengan perubahan** (sebutkan) / **tolak** (status quo berlanjut, bunyi T136(e) pada revisi riwayat berikutnya diterima sebagai sentinel berbayar-diagnosis).

---

## 5. Pencatatan ronde ini

- Usulan terdaftar sebagai **SI-76** di `docs/learning/IMPROVEMENT_PROPOSALS.md` (registri usulan perbaikan), status DECISION_NEEDED, menunggu keputusan user.
- Pesan protokol **MSG-GBG-20261204-027** (amplop di kepala dokumen ini) + entri RUN_LOG `usulan-perbaikan-t136-20261204`.
- Tidak ada keputusan proyek baru yang diklaim ronde ini (tidak ada keputusan yang diambil — hanya usulan yang disusun); tidak ada entri DECISIONS/CHANGELOG untuk penerapan, karena belum ada yang diterapkan. Bila user menyetujui, pencatatan keputusan + perubahan mengikuti pola D145-G pada ronde penerapan.
