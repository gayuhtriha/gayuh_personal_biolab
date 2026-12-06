# Penilaian: Agen LLM (Model Bahasa Besar) Eksternal lewat API Khusus sebagai Lapisan AI di atas Data Statistik

**Tanggal:** 2026-12-04 · **Pemicu:** pertanyaan user 2026-12-04 00:21 WIB — "Bagaimana dengan menambahkan agent llm external lewat api khusus untuk underlying ai diatas data statistik yg sudah solid"
**Penanggung jawab:** System R&D (agen riset & pengembangan sistem — pemimpin riset) bersama AI Engineer & Insight (agen penemu pola & wawasan) dan AI Chat Guardrails (agen pagar keamanan chat); pelaksana teknis di bawah piagam ketiganya; Muse agen induk koordinator akhir.
**Sifat ronde:** PENILAIAN SAJA. Tidak ada yang dibangun, tidak ada API yang disambungkan, tidak ada kunci yang dibuat, tidak ada keputusan lama yang diubah.
**Konteks keputusan user (pesan yang sama, 00:21 WIB):** semua gagasan produksi-tanpa-agen / belajar-mandiri — SI-50 (penilaian ulang gerbang berkala tertanam di pipa) sampai SI-58 (penilaian head-to-head pengawas perubahan sekuensial) — berstatus **IDE**, belum akan dilakukan; arah saat ini tetap seperti sekarang sambil terus mengoptimasi sistem dan model. Penilaian ini menghormati konteks itu: hasilnya bahan keputusan masa depan, bukan rencana pelaksanaan.

> Catatan baca: sesuai aturan laporan user 2026-12-03 23:44, setiap kode disertai arti singkatnya dalam bahasa awam pada penyebutan pertama.

---

## Bagian 1 — Jawaban ringkas

**Secara teknis jalur ini layak dan perancah proyek luar biasa siap untuknya — justru karena basis statistiknya sudah solid. Tetapi jalur ini selalu merupakan keputusan user, tidak pernah pekerjaan langsung**, karena tiga hal yang tidak bisa diputuskan agen: (1) data kesehatan user keluar mesin ke penyedia API (antarmuka pemrograman berbayar milik perusahaan model), (2) ada biaya berjalan per siklus, (3) ada kunci API (kredensial akses berbayar) yang harus dikelola. Temuan yang paling menenangkan dari penilaian biaya: **pada skala proyek ini biayanya kecil** — taksiran satu siklus penemuan penuh berkisar US$0,15–0,40 (sekitar Rp2.500–6.600) pada model kelas menengah-atas; penghalang sesungguhnya bukan uang, melainkan tata kelola data keluar dan kunci. Temuan yang paling penting dari penilaian peran: nilai tambah terbesar ada pada peran **pengusul hipotesis** (pola PHA), nilai tambah terkecil — dan satu-satunya yang menabrak keputusan user yang sudah ada — adalah peran **penjawab chat**.

---

## Bagian 2 — Peta peran: apa yang bisa dilakukan agen LLM eksternal di atas basis statistik

Basis yang sudah solid dan menjadi lantai semua peran: angka dihitung kode (tidak pernah oleh model), gerbang statistik memutuskan terbit (selang kepercayaan tak menyentuh 0 + koreksi uji berganda + ambang lama), pemeriksa jawaban memeriksa angka/arah/sitasi, dan konteks yang diberikan ke model adalah konteks **terhitung** (dibangun kode dari snapshot, maksimal 8.000 token — terukur 7.947 pada keadaan terakhir). Model eksternal tidak menambah satu pun angka baru; ia menambah *penalaran dan bahasa* di atas angka yang sudah terbukti.

### Peran (a) — Pengusul hipotesis bergaya PHA (model menyusun rencana analisis tertulis + kode uji, mesin menjalankan, gerbang memutuskan)

Ini wilayah SI-42 (usulan jalur eksekusi kode tulisan model di dalam harness proyek — sudah terdaftar, PERLU KEPUTUSAN, TERBUKA). Penilaian ini tidak menggandakan SI-42; yang dinilai di sini adalah **sumber modelnya**: SI-42 membayangkan pengusul berjalan di dalam harness, dan pertanyaan user menambahkan pilihan "modelnya adalah LLM eksternal lewat API khusus".

- **Nilai tambah terukur vs keadaan sekarang:** siklus penemuan hari ini digerakkan agen rancangan (di luar aplikasi, saat agen berjalan — lihat penilaian arsitektur D153-G). Model API di dalam harness membuat usulan berbentuk rencana tertulis yang seragam dan terlacak (pasangan metrik, bingkai, jarak hari, syarat kelengkapan, uji yang dipakai) dan dapat berjalan **terjadwal mengikuti sinkron**, bukan mengikuti ketersediaan agen. Ukuran mutu yang dipakai proyek untuk menilai pengusul sudah ada dari bukti primer: mutu rencana 75,6% dan lolos kode upaya-pertama 75,5% pada sistem PHA [A1].
- **Bukti luar terkuat:** PHA ("The anatomy of a personal health agent", Nature 2026) [A1] — sistem agen kesehatan personal tercanggih yang diterbitkan: Agen Ilmu Datanya menulis rencana lalu kode, mesin menjalankan; mutu rencana agen 75,6% vs 53,7% model dasar; lolos kode 75,5% → 79,0% dengan lingkar koreksi-diri. Peringatan kerasnya juga dari sumber yang sama: model dasar sendirian hanya 5,3% pada dimensi menyadari data yang hilang (naik ke 66,5% hanya setelah dibungkus arsitektur agen + pemeriksaan) — artinya peran ini hanya aman **di dalam** harness proyek, tidak pernah sebagai penilai bebas. Pasangannya: agen rekayasa ML terbaik hanya meraih 16,9% medali pada upaya pertama di MLE-bench [A17] — kode tulisan model tidak pernah dipercaya tanpa harness + tes.
- **Data yang keluar:** paket konteks terhitung + digest registri pola (agregat dan metadata kelengkapan) — **bukan** seri mentah. Peran ini tidak membutuhkan satu pun titik detak mentah.

### Peran (b) — Penemu wawasan terjadwal di dalam harness (siklus agen penemu pola yang sekarang digerakkan agen rancangan, dijalankan pipa lewat API)

- **Nilai tambah terukur vs keadaan sekarang:** siklus penemuan saat ini terpicu peristiwa (D89-G: setiap sinkron manual selesai; D90-G: delapan jenis peristiwa) tetapi **eksekusinya adalah ronde agen** — tanpa agen, siklus tidak berjalan (kelas (c) pada penilaian arsitektur D153-G). Menjalankan siklus yang sama lewat API di dalam pipa mengubahnya menjadi mekanisme yang tetap hidup pada produksi self-hosted (inilah persis pilihan "jadwalkan lewat API model" pada SI-54 (paket pembekuan produksi-tanpa-agen)). Nilai tambahnya bukan mutu per siklus — pagarnya sama — melainkan **keberlangsungan**: penemuan tidak lagi bergantung pada sesi agen.
- **Bukti luar terkuat:** pola yang sama dengan peran (a) — PHA [A1] menjalankan siklus analisisnya sebagai layanan, bukan sebagai sesi manusiawi; konsensus multi-trajektori Finch pada Robin [A2] menunjukkan daftar pendek hasil konsensus lebih dapat dipercaya daripada satu lintasan. Di proyek, saringan refleksinya sudah terbangun dalam bentuk terprogram (SI-43 (saringan refleksi multi-sudut + konsensus untuk usulan pola) — SELESAI, 26 dari 47 usulan lolos, tab silang 21/0/5/21); peran (b) mengganti lintasan terprogram itu dengan lintasan model, yang mutunya **belum teruji** pada usulan proyek (dicatat sebagai kekurangan perancah di Bagian 3).
- **Data yang keluar:** sama dengan peran (a) — konteks terhitung per pemicu peristiwa.

### Peran (c) — Narator / penjawab di atas fakta terhitung (termasuk kemungkinan menjadi model chat)

- **⚠️ TANDA KEPUTUSAN LAMA:** user memutuskan 2026-12-02 bahwa **chat tetap pada AI bawaan Muse**. Mengusulkan model API eksternal sebagai penjawab chat berarti **mengubah keputusan itu** — penilaian ini menandainya secara eksplisit dan tidak merekomendasikannya secara diam-diam; ia dicatat sebagai pilihan yang hanya user yang boleh membuka kembali.
- **Nilai tambah terukur vs keadaan sekarang:** untuk narasi non-chat (narasi laporan, penjelasan pola terbit, draf wawasan harian), model khusus dapat memberi konsistensi gaya dan ketersediaan terjadwal. Ukuran risikonya sudah diketahui proyek: sistem penjawab kesehatan personal terbaik yang diterbitkan (PHIA [W4]) hanya 84% akurat pada pertanyaan angka, dan dukungan bukti di balik jawaban model hanya 60–65% walau akurasi biner 90–98% [W5] — karena itu peran narator hanya sah **di belakang pemeriksa yang sama** (cek-angka v3 (versi ketiga pemeriksa angka, arah, dan sitasi jawaban) — sudah terbangun, lihat Bagian 3). Dengan pemeriksa itu, nilai tambah narator murni soal bahasa, bukan kebenaran.
- **Data yang keluar:** konteks terhitung yang sama dengan yang hari ini diberikan ke AI bawaan (±8.000 token) — profil keluarnya **tidak lebih buruk** dari keadaan sekarang untuk chat, karena konteks yang sama memang sudah meninggalkan mesin ke platform Muse. Untuk narasi terjadwal, konteksnya paket fakta per laporan.

### Peran (d) — Pengekstrak label konteks hidup dari jurnal teks bebas (varian eksternal dari SI-48)

SI-48 (usulan ekstraksi label konteks dari jurnal teks bebas dengan konfirmasi user) sudah terdaftar dengan asumsi model chat bawaan proyek dan catatan "teks jurnal tidak keluar mesin". Varian API mengubah satu hal mendasar: **teks jurnal bebas adalah data paling pribadi per karakter di seluruh sistem** (tulisan tangan user tentang harinya), dan pada varian ini teks itu keluar ke penyedia.

- **Nilai tambah terukur:** bukti [A18] — model terbaik ±88% ketepatan ekstraksi teks bebas, kekokohan hanya ±4%; lingkar kritik-revisi diri menaikkan F1 0,828 → 0,911 pada ekstraksi klinis [A19]. Konfirmasi user tetap mekanisme pembuktiannya (usulan label tidak pernah menulis langsung).
- **Keadaan data user yang jujur:** jurnal saat ini **kosong** (pengukuran SI-38 (pengukuran kalibrasi radar anomali): ikutan jurnal 0 dari 16 hari peringatan; kedua simpanan peristiwa memang kosong). Peran ini menilai udara kosong sampai jurnal terisi — tahap pertamanya hanya layak berbentuk protokol + contoh buatan, bukan uji nyata.

### Peran (e) — Asisten riset literatur untuk agen rancangan (pembaca/penyintesis sumber luar di bawah aturan sitasi terverifikasi)

- **Nilai tambah terukur:** ronde riset seperti tiga ronde malam ini membaca puluhan sumber primer; model API khusus dapat menjadi pembaca pertama yang menyusun draf sintesis, sementara verifikasi tetap pada registri sitasi proyek (54 sumber terverifikasi yang dibangun kode — SI-49 (ambil-lalu-verifikasi sitasi terverifikasi untuk jawaban chat), SELESAI) dan pemeriksaan manusia/agen. Pola ambil-lalu-verifikasi yang sama yang dipakai agen pakar PHA [A1].
- **Batas jujurnya:** peran ini membantu pekerjaan agen rancangan, bukan sistem produksi; data yang keluar adalah pertanyaan riset (bukan data kesehatan), sehingga profil datanya paling ringan dari semua peran — yang keluar adalah *topik*, bukan *data user*.

---

## Bagian 3 — Kesiapan perancah: apa yang sudah siap, apa yang masih kurang

### Sudah siap (terbangun dan teruji)

1. **Pemeriksa jawaban tiga lapis** — cek-angka v3 memeriksa angka (vs hitungan kode), arah hubungan pola (SI-34 (pemeriksa arah hubungan pola)), dan sitasi literatur (SI-49: sitasi harus ada di registri 54 sumber terverifikasi DAN mendukung klaimnya; sitasi karangan [P99] (nomor paper yang tidak ada) dan sitasi tak mendukung [A17] tertangkap pada tes T139 (tes pengunci bukti kasus pemeriksa sitasi)). Semua kegagalan bersifat gagal-tertutup: kalimat ditahan dan diganti pernyataan jujur. Inilah satu-satunya alasan peran narator/pengusul dapat dinilai sama sekali.
2. **Konteks terhitung yang ringkas dan terpilih** — konteks chat dibangun kode dari snapshot (bukan dari data mentah), maksimal 8.000 token, dan sejak SI-40 (seleksi wawasan relevan-pertanyaan untuk konteks chat) isinya dipilih per pertanyaan (pola relevan lengkap, sisanya indeks satu baris). Paket inilah yang akan menjadi muatan keluar untuk peran (a)/(b)/(c) — minimisasi data sudah terjadi secara struktural.
3. **Gerbang statistik yang tidak bisa ditawar model** — pola P ditegakkan gerbang keras di dalam hitungan blok; pola W dinilai gerbang live saat snapshot dibangun; PENILAIAN_GERBANG.json (berkas hasil penilaian ulang gerbang berkala) hanya pembanding. Model mengusulkan; gerbang memutuskan; tidak ada jalur keluaran model yang melewati gerbang.
4. **Harness tes** — 174 tes keadaan + 6 tes hermetik (berfixture beku) + 15 tes laporan; setiap modul bayangan malam ini dikunci tesnya masing-masing (T136–T141). Usulan model yang masuk harness mewarisi jaring ini.
5. **Substrat pencatatan** — RUN_LOG (log semua run tercatat), registri kesalahan, dan tanda terima membuat setiap siklus (termasuk siklus gagal) tercatat; prasyarat audit untuk siklus berbayar.

### Masih kurang (wajib ada sebelum peran mana pun aman dijalankan)

1. **Belum ada lapisan keluar (egress) sama sekali** — by design: tidak ada klien API, tidak ada kunci, tidak ada kode jaringan selain penarik data Garmin. Yang kurang bukan sekadar klien: (i) **paket konteks khusus-API** yang dibekukan bentuknya dan **tercatat isinya per panggilan** (log keluar: kapan, peran apa, berapa token, hash paket) — tanpa ini, janji "hanya agregat yang keluar" tidak dapat dibuktikan sesudahnya; (ii) **penyunting identitas** — konteks terhitung saat ini tidak membawa nama/akun, tetapi tanggal dan pola hidup adalah identitas tersirat; batas ini harus dinyatakan, bukan disembunyikan.
2. **Pemeriksa belum menilai KODE tulisan model** — inti terbuka SI-42: sebelum kode model boleh berjalan, perlu gerbang kode (daftar pustaka yang diizinkan, eksekusi tanpa jaringan, batas waktu/memori, peninjauan diff terhadap harness). Pemeriksa angka memeriksa *klaim*, bukan *program*.
3. **Belum ada penghitung biaya dan pembatas anggaran per siklus** — pipa hari ini tidak punya konsep biaya; siklus API wajib punya pagu keras (mis. pagu token per siklus + pagu rupiah per bulan) yang menghentikan siklus secara gagal-tertutup, bukan membiarkannya berputar dalam lingkar koreksi-diri tanpa batas (lingkar PHA berhenti pada galat; lingkar yang buruk dapat berhenti pada tagihan).
4. **Semantik gagal jaringan belum ada di pipa** — pipa saat ini hanya bergantung pada jaringan Garmin. Timeout, batas laju (429), dan kuota habis pada API model harus berarti "siklus dilewati dan tercatat", tidak pernah "sinkron gagal" — aturan ini belum tertulis di mana pun karena belum dibutuhkan.
5. **Mutu lintasan model untuk refleksi belum teruji** — SI-43 berjalan terprogram; menggantinya dengan lintasan model (peran (b)) membutuhkan penilaian head-to-head pada 47 usulan tercatat yang sama sebelum dipercaya (bahan pembandingnya sudah ada: REFLEKSI_USULAN.json (substrat hasil saringan refleksi)).

---

## Bagian 4 — Konsekuensi yang wajib jujur

### 4.1 Data kesehatan yang keluar, per peran (minimisasi data)

| Peran | Yang keluar | Yang TIDAK pernah keluar (semua peran) |
|---|---|---|
| (a) Pengusul PHA | Konteks terhitung ≤8.000 token (agregat harian, pola + status gerbang, metadata kelengkapan) + digest registri pola | Seri detak mentah (33.744 titik), data mentah Garmin per panggilan API, nama/akun |
| (b) Penemu terjadwal | Sama dengan (a), per pemicu peristiwa | Sama |
| (c) Narator/chat | Konteks terhitung yang sama dengan yang hari ini ke AI bawaan + pertanyaan user | Sama; pertanyaan user adalah teks bebas user sendiri (sudah keluar pada chat hari ini) |
| (d) Ekstraktor jurnal | **Teks jurnal bebas apa adanya** — data terpadat-privasi di sistem | — (inilah mengapa peran ini paling berat profilnya) |
| (e) Asisten riset | Pertanyaan/topik riset | Tidak ada data kesehatan sama sekali |

Dua kejujuran yang menyertai tabel ini: (1) agregat harian 64 hari + pola hidup tetaplah data kesehatan yang dapat mengidentifikasi — minimisasi mengurangi permukaan, tidak menghapus sifatnya; (2) kebijakan penyedia membedakan segalanya: **tingkat gratis Gemini API memakai isi kiriman untuk memperbaiki produk Google dan dapat dibaca peninjau manusia** (Ketentuan Tambahan Gemini API, berlaku 23 Mar 2026 [C6][C7]) — untuk data kesehatan, tingkat gratis **gugur seketika**; hanya tingkat berbayar (isi tidak dipakai melatih model) yang boleh dinilai, dan pada Gemini retensi log pemantauan penyalahgunaan adalah 55 hari [C7], dengan retensi nol hanya tersedia lewat Vertex AI (platform perusahaan Google) [C7]. Kebijakan Anthropic dan OpenAI untuk API berbayar — data API tidak dipakai melatih model secara bawaan — adalah kebijakan terbit yang dikenal luas, tetapi **tidak dibuka ulang pada ronde ini**; statusnya dicatat sebagai *wajib verifikasi ulang dari teks ketentuan resmi sebelum keputusan apa pun* (lihat daftar sumber).

### 4.2 Biaya per siklus (TAKSIRAN — semua angka di sub-bagian ini taksiran)

Asumsi bentuk siklus (dinyatakan, bukan disembunyikan): satu siklus penemuan penuh peran (a)/(b) ≈ 50.000 token masuk (paket konteks ±12.000 per panggilan × panggilan rencana + dua upaya kode + tiga lintasan refleksi) dan ±10.000 token keluar (rencana ±1.500, kode ±3.000 × 2, refleksi ±800 × 3). Harga terbit per 1 juta token sebagaimana dibaca dari halaman harga resmi oleh sumber-sumber [C1]–[C5] (akhir Nov–awal Des 2026). Kurs taksiran Rp16.500/US$1.

| Model kandidat | Harga masuk/keluar per 1 jt token | Taksiran biaya 1 siklus penemuan | Taksiran 10 siklus/bulan |
|---|---|---|---|
| Claude Sonnet 5.5 (Anthropic) | US$2 / US$10 | ±US$0,20 (±Rp3.300) | ±US$2,00 |
| Claude Opus 5.5 (Anthropic) | US$4 / US$20 | ±US$0,40 (±Rp6.600) | ±US$4,00 |
| GPT-6.1 Sol (OpenAI) | US$2 / US$10 | ±US$0,20 | ±US$2,00 |
| GPT-5 (OpenAI) | US$1,25 / US$10 | ±US$0,16 | ±US$1,60 |
| Gemini 4 Neon (Google) | US$3 / US$15 | ±US$0,30 | ±US$3,00 |
| Gemini 4 Hydrogen (Google) | US$1,50 / US$7,50 | ±US$0,15 (±Rp2.500) | ±US$1,50 |

Peran (c) per jawaban: konteks ±8.000 masuk + ±700 keluar ≈ US$0,023 pada kelas Sonnet (±Rp380); 100 jawaban/bulan ≈ US$2,30. Peran (d) per entri jurnal: ±1.200 masuk + ±200 keluar < US$0,005 — dapat diabaikan. Peran (e) per ronde riset: ±150.000 masuk + ±15.000 keluar ≈ US$0,45 pada kelas Sonnet. Mode Batch/Flex (pemrosesan antre, bukan seketika) memotong harga hingga separuh di Anthropic dan Google [C1][C5] — cocok untuk siklus terjadwal yang tidak mengejar waktu. **Kesimpulan biaya: pada pola pemakaian proyek, seluruh peran bersama-sama berada di kisaran satu digit dolar AS per bulan.** Biaya bukan penghalang; ia hanya alasan jalur ini tetap keputusan user (ada tagihan sama sekali).

### 4.3 Pengelolaan kunci API

Mengikuti aturan proyek yang sudah mengikat (kunci/token tidak pernah muncul di UI, konsol, log, data mentah tersimpan, atau konteks chat): kunci API khusus ini wajib (i) disimpan lewat Secure Vault (penyimpanan kredensial aman Muse) / alur konektor resmi — tidak pernah di berkas konfigurasi proyek, tidak pernah di `config.json`; (ii) hanya dibaca oleh proses pipa pada saat panggilan, tidak pernah ditulis ke substrat/log (log keluar mencatat hash paket dan jumlah token, bukan kunci dan bukan isi lengkap); (iii) terpisah per peran bila penyedia mengizinkan (kunci penemuan ≠ kunci narator) agar kebocoran satu kunci tidak membuka semua peran; (iv) dapat dicabut user kapan pun tanpa mengubah kode — pencabutan = semua peran API berhenti gagal-tertutup.

### 4.4 Keandalan dan perilaku gagal

Aturan yang diusulkan penilaian ini (belum berlaku — menjadi isi usulan): API tidak menjawab / batas laju / kuota habis / keluaran model tidak sah bentuknya → siklus **dilewati dan tercatat** di RUN_LOG sebagai kegagalan bernama; sinkron dan gerbang **tidak pernah** bergantung pada API; tidak ada antrean ulang diam-diam yang dapat menggandakan biaya; keluaran model yang gagal pemeriksaan (angka/arah/sitasi/kode) ditahan persis seperti jawaban chat hari ini ditahan. Model adalah penasihat yang boleh absen; sistem statistik adalah tulang punggung yang tidak boleh absen.

### 4.5 Perbedaan mendasar vs visi self-hosted murni

SI-54 mencatat tiga pilihan untuk kemampuan yang berhenti tanpa model di hosting: bekukan / jadwalkan lewat API model / terima berhenti. Penilaian ini menegaskan harga pilihan kedua apa adanya: produksi berhenti menjadi murni — ia bergantung pada internet, pada keberlangsungan dan kebijakan penyedia, pada kunci berbayar, dan sebagian data terhitung meninggalkan rumah pada setiap siklus. Pilihan itu **per peran**, bukan paket: user dapat membuka jalur API untuk penemuan (peran (a)/(b)) sambil tetap membekukan chat, atau sebaliknya. Dan jalur ini tidak membatalkan visi self-hosted: semua peran API bersifat *tambahan di atas* lapisan deterministik yang tetap berjalan penuh tanpanya (kelas (a) penilaian arsitektur D153-G).

---

## Bagian 5 — Kandidat penyedia/model, head-to-head pada kriteria proyek

| Kriteria | Anthropic Claude (Sonnet 5.5 / Opus 5.5) | OpenAI (GPT-6.1 Sol / GPT-5) | Google Gemini (4 Neon / 4 Hydrogen) |
|---|---|---|---|
| Harga terbit (masuk/keluar per 1 jt) [C1][C2][C3] | $2/$10 · $4/$20 | $2/$10 · $1,25/$10 | $3/$15 · $1,50/$7,50 |
| Batas konteks | 1 jt token (kelas Sonnet/Opus) [C1] | 400 rb token (GPT-5) [C3] | 1 jt token (kelas Gemini 4) [C5] |
| Bukti penalaran analisis yang relevan | Keluarga model yang sama dengan AI bawaan proyek saat ini (kontinuitas perilaku pagar chat) | Bukti agen kuat umum (MLE-bench lintas penyedia [A17]) | **Satu-satunya yang punya bukti primer pada peran persis ini**: PHA dibangun di atas keluarga Gemini [A1] |
| Kebijakan data (berbayar) | Tidak melatih dari data API (kebijakan terbit; verifikasi ulang wajib — Bagian 4.1) | Sama (verifikasi ulang wajib) | Terverifikasi ronde ini [C6][C7]: berbayar tidak dipakai melatih; **gratis dipakai + dapat dibaca peninjau manusia → gratis gugur**; log pemantauan 55 hari; retensi nol hanya Vertex AI |
| Diskon antre | Batch −50% [C1] | Batch tersedia [C3] | Batch/Flex −50% [C5] |
| Catatan proyek | Kunci terpisah dari langganan Muse (API ditagih sendiri) [C1] | Harga berubah paling sering (dua keluarga harga bertumpuk di halaman yang sama) [C2][C3] | Harga Gemini 4 baru naik 1 Des 2026 (Carbon/Argon $2→$4) — harga kelas atasnya bergerak [C5] |

**Rekomendasi pemilik (bahan keputusan, bukan keputusan):** untuk peran pengusul/penemu, bukti primer menunjuk kelas frontier (PHA memakai kelas itu); untuk peran narator/ekstraktor, kelas menengah (Sonnet 5.5 / GPT-6.1 Sol / Gemini 4 Hydrogen) adalah titik manis biaya-mutu; tidak ada alasan proyek memilih penyedia sebelum user memutuskan *peran* mana dulu — pilihan penyedia adalah anak keputusan peran, dan head-to-head sesungguhnya (mutu rencana atas konteks proyek sendiri) adalah tahap pertama yang diusulkan pada SI-59 (usulan gerbang keputusan jalur API) di bawah.

---

## Bagian 6 — Usulan terdaftar (ringkasan; teks penuh di registri IMPROVEMENT_PROPOSALS)

Semua berlabel **PERLU KEPUTUSAN** — jalur ini selalu keputusan user (kredensial, data keluar, biaya):

- **SI-59** (gerbang keputusan paket jalur agen LLM eksternal lewat API khusus) — keputusan payung: peran mana yang dibuka, penyedia/model per peran, aturan minimisasi data, pengelolaan kunci, pagu biaya. Tahap pertama yang diusulkan bila disetujui: head-to-head rencana-saja (tanpa eksekusi kode) antara 2–3 model kandidat atas paket konteks terhitung yang sama dengan siklus penemuan saat ini, dinilai dengan ukuran mutu rencana PHA [A1] + biaya nyata tercatat. Pemilik: System R&D + AI Engineer & Insight + AI Chat Guardrails.
- **SI-60** (peran pengusul PHA lewat API — pelaksanaan peran (a) sesudah SI-42 dan SI-59 diputuskan) — tahap pertama: usulan rencana tertulis saja masuk antrean gerbang yang sama; kode tulisan model tetap tidak berjalan sampai gerbang kode Bagian 3.2 ada.
- **SI-61** (peran penemu terjadwal di dalam harness lewat API — peran (b); pasangan keberlangsungan SI-54) — tahap pertama: siklus bayangan paralel sesudah sinkron, hasil dibandingkan dengan siklus agen rancangan atas pemicu yang sama, tidak menulis apa pun ke registri resmi.
- **SI-62** (peran narator lewat API termasuk opsi chat — peran (c); **DITANDAI mengubah keputusan user 2026-12-02 bahwa chat tetap pada AI bawaan Muse**) — tahap pertama: perbandingan buta atas jawaban contoh dari fakta yang sama di bawah pemeriksa v3 yang sama, tanpa menyentuh chat live.
- Peran (d) tidak dibuatkan nomor sendiri: ia adalah varian SI-48 (usulan ekstraksi label jurnal) dengan profil data keluar yang berbeda — dicatat sebagai catatan penilaian di bagian ini dan wajib dinilai bersama SI-39 (usulan label konteks satu-ketuk sesudah hari deviasi) + SI-48 bila jurnal sudah terisi. Peran (e) tidak dibuatkan nomor: ia cara kerja agen rancangan, bukan kemampuan sistem — dicatat sebagai pola kerja R&D, bukan usulan sistem.

## Bagian 7 — Vonis negatif dan batas yang ditegaskan ulang

1. **Model menghitung angka sendiri — DITOLAK, ditegaskan ulang** dengan bukti yang sama seperti D151-G: akurasi numerik sistem terbaik 84% [W4], lolos kode upaya pertama terbaik 75,5% [A1], kesadaran data hilang model dasar 5,3% [A1]. Jalur API tidak mengubah satu pun angka ini.
2. **Mengirim seri mentah ke API — DITOLAK untuk semua peran**: tidak ada peran yang membutuhkannya; konteks terhitung adalah langit-langit keluar yang sah.
3. **Tingkat gratis penyedia untuk data kesehatan — DITOLAK** (terverifikasi untuk Gemini [C6][C7]; berlaku sebagai aturan umum penilaian ini).
4. **Mengganti model chat tanpa keputusan eksplisit — TIDAK DIUSULKAN**: peran (c) dicatat dengan tanda keputusan lama, bukan sebagai rekomendasi.
5. **Ketergantungan sinkron pada API — DITOLAK**: kegagalan API tidak boleh pernah menggagalkan sinkron atau gerbang (Bagian 4.4).

## Sumber

Sumber [A] dan [W] dirujuk dari registri terverifikasi riset 2026-12-03 (tidak diriset ulang): [A1] PHA, Nature 2026; [A2] Robin/Finch, Nature 2026; [A17] MLE-bench; [A18] evaluasi ekstraksi 17 LLM; [A19] kritik-revisi diri ekstraksi klinis; [W4] PHIA, Nature Communications 2026; [W5] dukungan bukti jawaban model 60–65%.

Sumber baru ronde ini (harga & kebijakan — dibuka 2026-12-04, status verifikasi dinyatakan per sumber):
- **[C1]** Ringkasan harga Anthropic yang membaca halaman harga resmi Anthropic (terverifikasi silang dua sumber independen, dibaca 20 Okt & 2 Nov 2026): Sonnet 5.5 $2/$10, Opus 5.5 $4/$20, Fable 5.1 $10/$50, Haiku 5.5 $0,10/$0,50; konteks 1 jt; Batch −50%. Status: harga TERBUKA lewat sumber sekunder yang mengutip halaman resmi — bukan tangkapan langsung halaman resmi.
- **[C2]** Apievangelist, membaca halaman harga resmi OpenAI 5 Nov 2026: GPT-6 Astra $10/$50, GPT-6.1 Sol $2/$10, GPT-5 $1,25/$10, GPT-5 mini $0,25/$2, nano $0,05/$0,40. Status: sama dengan [C1].
- **[C3]** Cermin halaman harga pengembang OpenAI (developers.openai.com): GPT-5.2 $1,75/$14, GPT-5 $1,25/$10 (konteks 400 rb), mini/nano sama dengan [C2]. Status: sama dengan [C1].
- **[C4]** SysArt, membaca halaman harga resmi Gemini per 1 Des 2026: Carbon/Argon $4/$20, Neon $3/$15, Hydrogen $1,50/$7,50, 3.8 Flash $0,75/$3,75, 3.5 Flash-Lite $0,30/$2,50; tingkat gratis ada untuk Hydrogen/Flash. Status: sama dengan [C1].
- **[C5]** AIHub + halaman harga platform Google Cloud, membaca halaman resmi Google 30 Nov 2026: jadwal kenaikan 1 Des 2026 (Carbon/Argon $2/$10 → $4/$20), Batch/Flex separuh harga, konteks Gemini 4 hingga 1 jt token. Status: sama dengan [C1].
- **[C6]** Gemini Lab, pembacaan baris-per-baris Ketentuan Tambahan Gemini API: layanan tak berbayar — isi dipakai menyediakan/memperbaiki/mengembangkan produk Google dan dapat diproses peninjau manusia; layanan berbayar — tidak dipakai memperbaiki produk; log berbayar disimpan terbatas untuk deteksi pelanggaran. Status: TERVERIFIKASI sebagai pembacaan ketentuan resmi (teks ketentuan itu sendiri tidak dibuka ulang kata-per-kata ronde ini).
- **[C7]** SysArt (data & GDPR) + ringkasan Vertex AI: retensi log pemantauan penyalahgunaan Gemini 55 hari; retensi nol hanya Vertex AI; aturan Eropa dikecualikan. Status: sama dengan [C6].
- **Belum diverifikasi ulang ronde ini (dinyatakan terbuka):** teks kebijakan data API Anthropic dan OpenAI (retensi pemantauan ±30 hari, program retensi nol) — dikenal dari dokumentasi kebijakan kedua penyedia, wajib dibaca dari teks resmi sebelum keputusan penyedia apa pun.

---

## Arsip pesan resmi

**MSG-GBG-20261204-001** — DARI: System R&D (pemimpin riset) + AI Engineer & Insight + AI Chat Guardrails · KE: Orchestrator, Muse (agen induk) · JENIS: RECOMMENDATION · TOPIK: Penilaian agen LLM eksternal lewat API khusus di atas basis statistik · PRIORITAS: normal · ISI: penilaian selesai — jalur layak secara teknis dan perancah siap sebagian (pemeriksa v3, konteks terhitung, gerbang); empat kekurangan perancah wajib mendahului peran mana pun (lapisan keluar tercatat, gerbang kode tulisan model, pagu biaya, semantik gagal jaringan); biaya bukan penghalang (taksiran siklus penuh US$0,15–0,40); penghalang sesungguhnya tata kelola data keluar + kunci; tingkat gratis penyedia gugur untuk data kesehatan; peran narator/chat DITANDAI mengubah keputusan user 2026-12-02 · BUKTI: dokumen ini + sumber [C1]–[C7] · TINDAK LANJUT: usulan SI-59 s.d. SI-62 terdaftar PERLU KEPUTUSAN; tidak ada pembangunan/penyambungan yang diusulkan ronde ini · BATAS TANGGAPAN: keputusan user, tanpa tenggat.
