# Riset Perdana: Perkembangan Model AI & Kompetitor Industri Kesehatan

```
MSG-GBG-20261204-015
DARI: System R&D (agen riset & pengembangan sistem — pemimpin riset) +
      AI Engineer & Insight (agen penemu pola & wawasan) +
      Computation (agen perhitungan)
KE: semua agen rancangan; Muse (agen induk)
JENIS: LEARNING_SHARE + PROPOSAL
TOPIK: Riset perdana perkembangan AI & kompetitor industri kesehatan
       (perintah user 2026-12-04 10:55 WIB; irama 2x sebulan)
PRIORITAS: Normal — bahan referensi berkelanjutan; tidak ada butir
           yang menghalangi pekerjaan berjalan
BUKTI: dokumen ini (registri sumber [C1]–[C29] dengan status
       verifikasi per sumber); D160-G / Entri 95-G
TINDAK LANJUT: tahap pertama tiap usulan SI-66 s.d. SI-71 menunggu
       giliran skema (yang LANGSUNG) atau keputusan user (yang
       PERLU KEPUTUSAN); siklus riset berikutnya menilai delta
BATAS TANGGAPAN: siklus riset berikutnya (irama 2x sebulan)
```

**Tanggal:** 2026-12-04 · **Pemicu:** perintah user 2026-12-04 10:55 WIB — selain riset literatur, riset juga (a) perkembangan model AI terbaru, (b) perkembangan AI di industri kesehatan/wearable termasuk kompetitor (Coros, Polar, Suunto, Whoop, Oura, Garmin sebagai pembanding kandang sendiri), (c) fitur terbaru kompetitor, (d) potensi implementasi AI untuk sistem ini; hasil menjadi referensi fitur/algoritma/pipeline tambahan untuk perbaikan berkelanjutan. Irama ditetapkan user: **berkala 2x sebulan, cukup** — ronde ini pelaksanaan perdana + iramanya dicatat di agenda (bukan jadwal otomatis).
**Penanggung jawab:** System R&D (agen riset & pengembangan sistem — pemimpin riset) bersama AI Engineer & Insight (agen penemu pola & wawasan) dan Computation (agen perhitungan); pelaksana riset luar bekerja di bawah piagam ketiganya; Muse agen induk koordinator akhir.
**Sifat ronde:** RISET + PENCATATAN saja. Tidak ada yang dibangun, tidak ada model yang dipasang/diuji, tidak ada kode yang berubah. Produksi tidak disentuh; tanpa sinkron.
**Keadaan sistem acuan penilaian:** data user 65 hari (2026-10-01 s.d. 2026-12-04), seri detak intra-hari 33.961 titik, 32 aktivitas, snapshot 45 blok; pagar proyek: angka dihitung kode, gerbang statistik memutuskan (selang kepercayaan tak menyentuh 0 + koreksi uji berganda + ambang), pemeriksa memverifikasi, **tanpa peramalan, tanpa diagnosis**, CPU saja, lisensi harus aman untuk pemakaian personal berkelanjutan.

> Catatan baca: sesuai aturan laporan user 2026-12-03 23:44, setiap kode disertai arti singkatnya dalam bahasa awam pada penyebutan pertama. Klaim pemasaran kompetitor selalu dinyatakan sebagai **klaim**; yang terbukti/diketahui dari dokumen metode atau sumber independen dinyatakan **diketahui**.

---

## Bagian 1 — Jawaban ringkas

1. **Model fondasi deret waktu generasi 2025–2026 hampir semuanya tetap model ramalan** (Chronos-2, Moirai 2.0, TimesFM 2.5, Toto 2.0) — pagar "tanpa peramalan" menolak semuanya, dan penolakan lama proyek atas TimesFM **terkonfirmasi tidak berubah** oleh versi barunya. Satu-satunya pengecualian fungsional: **TimeRCD**, model fondasi pertama yang memang dibangun untuk deteksi anomali dari konteks (bukan sisa ramalan) — kandidat bersyarat, karena ketersediaan bobotnya belum terverifikasi.
2. **Kemenangan riset kali ini ada di pinggiran yang sah:** TabPFN v2 (model fondasi *tabular* untuk data kecil, terbit di Nature) yang rezim datanya persis tabel harian proyek (65 baris); dua perbaikan lapis kalibrasi konformal yang sudah dimiliki proyek (pemilihan set kalibrasi beragam — murah, murni prosedur; pembobotan tahan-geser); dan tiga bukti primer baru (HEARTS, LifeAgentBench, AskWearables) bahwa arsitektur proyek — kode menghitung, model hanya menceritakan paket terhitung — adalah desain yang **terukur menang**, bukan sekadar pilihan hati-hati.
3. **Peta kompetitor menegaskan keunggulan struktural sistem ini.** Telaah ilmiah Doherty et al. 2025 atas 14 skor komposit dari 10 produsen menemukan **tidak satu pun produsen mengungkap rumus skornya** dan sedikit yang punya validasi peer-review untuk skornya [C16]. Tren industri 2025–2026 justru bergerak ke arah berlawanan dari pagar proyek: skor "usia" (WHOOP Age, Oura Cardiovascular Age), estimasi tekanan darah tanpa manset (WHOOP Blood Pressure Insights — berbuah **surat peringatan FDA Juli 2025**), dan bahasa deteksi dini penyakit. Yang paling mendekati etos proyek: Suunto ZoneSense (metode DDFA diterbitkan + paper peer-review terbuka, termasuk batas akurasinya ±10 bpm) — tetapi datanya (interval R-R sejati dari chest strap) tidak disediakan API Garmin proyek, jadi metodenya tidak bisa diadopsi.
4. **Enam usulan terdaftar: SI-66 s.d. SI-71** (Bagian 5) — masing-masing dengan tahap pertama; tidak satu pun mengubah ambang/kontrak/kalibrasi. Vonis negatif tegas tercatat untuk 11 arah (Bagian 6).

---

## Bagian 2 — Perkembangan model AI terkini (15 temuan, sumber [C1]–[C15])

### Tema 1 — Model fondasi deret waktu

**2.1 Chronos-2 (Amazon, Okt 2025) [C1] — TOLAK.** Penerus Chronos menjadi "universal": membaca banyak seri sekaligus plus faktor pendamping lewat group attention, 120 juta parameter. Terverifikasi dari abstrak arXiv. Seluruh kemampuan resminya adalah peramalan; tidak ada API embedding/anomali/deskriptif resmi. Skor benchmark tidak bisa menawar pagar.

**2.2 Moirai 2.0 (Salesforce, Nov 2025) [C2] — TOLAK.** Arsitektur disederhanakan (decoder-only, keluaran kuantil): 2× lebih cepat, 30× lebih kecil, skor lebih baik — pelajaran industrinya (model kecil-cepat menang) mendukung pilihan CPU proyek. Tetap peramalan saja; lisensi bobotnya **tidak terverifikasi** dari sumber primer (klaim sekunder menyebut non-komersial).

**2.3 TimesFM 2.5 (Google, Sep 2025) [C3] — TOLAK (tetap).** Menyusut ke 200M parameter, konteks 16.000 titik, kovariat via XReg. Terverifikasi dari repositori resmi. Alasan penolakan lama proyek bukan ukuran/konteks melainkan ketiadaan fungsi yang diizinkan pagar — versi baru tidak menyentuhnya. Penolakan proyek atas TimesFM dinyatakan tetap berlaku, kini dengan bukti versi terbaru.

**2.4 TimeRCD (Sep 2025) [C4] — KANDIDAT BERSYARAT (→ SI-69).** Model fondasi pertama yang dilatih khusus untuk deteksi anomali dengan cara *Relative Context Discrepancy*: menilai keserasian satu jendela terhadap konteks sekitarnya — kewajaran dari konteks lokal data itu sendiri, bukan dari sisa ramalan. Mengungguli model fondasi umum maupun khusus-anomali pada sebagian besar pengaturan zero-shot di benchmarknya (klaim paper, terverifikasi dari abstrak arXiv; ada riwayat penarikan versi antara — perlu kehati-hatian). **Tidak terverifikasi: ketersediaan bobot/kode publik dan lisensinya.** Secara konsep ini fungsi yang paling selaras pagar di Tema 1: deviasi deskriptif atas seri detak intra-hari, dengan skor model hanya sebagai sinyal calon dan ambang tetap milik gerbang statistik proyek.

**2.5 Toto 2.0 (Datadog, Apr 2026) [C5] — TOLAK untuk dipakai, PANTAU sebagai tolok ukuran.** Keluarga 4M–2,5B parameter, semua checkpoint Apache-2.0; ukuran 4M (16 MB) resmi dipasarkan untuk edge/CPU dengan latensi ±3,8 ms (kartu model resmi, terverifikasi). Fungsinya peramalan observabilitas server — tidak dipakai. Nilainya: bukti industri bahwa "model fondasi pasti terlalu berat untuk CPU" bukan lagi argumen prinsip; uji bayangan model anomali/embedding sekelas 4M–22M di CPU realistis.

### Tema 2 — Model bahasa / agen kesehatan personal

**2.6 HealthBench (OpenAI, Mei 2025) [C6] — KANDIDAT METODE (→ SI-70).** Standar penilaian jawaban kesehatan bergeser dari pilihan ganda ke percakapan terbuka yang dinilai 48.562 kriteria rubrik tertulis oleh 262 dokter (5.000 percakapan; skor o3 60%, varian Hard tertinggi 32% saat rilis). Terverifikasi dari halaman resmi OpenAI. Yang diadopsi proyek adalah disiplin rubriknya untuk QA (penjaminan mutu) narasi chat — bukan modelnya.

**2.7 HEARTS (UCLA + Google Research, 2026) [C7] — KANDIDAT BENCHMARK + bukti arsitektur.** Benchmark penalaran seri kesehatan terlengkap sejauh ini (16 dataset, 110 tugas, >20 ribu sampel, 14–16 LLM terdepan termasuk rezim agen yang menulis & menjalankan kode). Temuan kualitatif terverifikasi dari abstrak arXiv: **LLM jauh di bawah model khusus pada penalaran seri kesehatan**, dan skor seri hanya berkorelasi lemah dengan skor penalaran umum. Angka rinci per-model hanya dari sumber sekunder — tidak dikutip sebagai terverifikasi. Ini bukti eksternal terkuat sejauh ini untuk tidak pernah menyerahkan seri mentah ke LLM untuk "bernalar sendiri".

**2.8 LifeAgentBench + LifeAgent (2026) [C8] — KANDIDAT POLA.** Benchmark 22.573 pertanyaan kesehatan gaya hidup; hambatan utama 11 LLM yang dievaluasi persis di agregasi jangka panjang dan penalaran lintas-dimensi; agen LifeAgent menang bukan dengan model lebih besar melainkan pengambilan bukti multi-langkah + **agregasi deterministik di luar LLM**. Terverifikasi dari abstrak arXiv. Validasi independen atas pola proyek; daftar kategori pertanyaan jangka panjangnya layak menjadi daftar uji regresi chat.

**2.9 AskWearables (2026) [C9] — KANDIDAT POLA TERKUAT.** Sebuah perantara (broker) menerjemahkan pertanyaan menjadi kueri bertipe yang dijalankan kode teruji; LLM perencana tidak pernah melihat rekaman mentah dan hanya menerima paket jawaban pendek. Hasil terverifikasi dari abstrak + pendahuluan arXiv: pada 100 pertanyaan berkebenaran-diketahui (9 model), akurasi gabungan **+14 poin** vs konteks mentah (interval 95%: 10–18); kebocoran privasi konteks mentah 55,0% vs broker 1 dari 300 run; broker menolak 84% pertanyaan di luar cakupan (vs 48%). Kelemahan diakui papernya sendiri (akurasi pada subset terjawab sempat di bawah konteks mentah sebelum langkah perbaikan pra-registrasi). Bukti kuantitatif terbaru bahwa paket konteks terhitung — desain proyek saat ini — mengalahkan "beri semua data ke model".

**2.10 JETS (Empirical Health, lokakarya NeurIPS 2025) [C10] — PANTAU (ide saja).** Model fondasi wearable bergaya JEPA atas data perilaku harian tak teratur (63 kanal, ±3 juta hari-orang) — format data paling mirip data harian proyek. Tetapi: tugas hilirnya prediksi diagnosis (tertolak pagar), dan provenance lemah — tidak ada arXiv, sumbernya poster lokakarya + blog perusahaan; ketersediaan bobot **tidak terverifikasi**. Yang dicatat hanya ide representasinya (tokenisasi triplet waktu–nilai–jenis metrik untuk data malam non-wear).

### Tema 3 — Kalibrasi & ketidakpastian

**2.11 Konformal tahan-geser via optimal transport (NeurIPS 2025) [C11] — KANDIDAT (→ SI-68).** Janji cakupan konformal batal bila distribusi bergeser; metode ini membobot ulang data kalibrasi lama memakai jarak optimal transport terhadap data baru *tanpa label* (pada pergeseran berat, cakupan pulih dari ±30% ke ±71–80% dari target 90%). Terverifikasi dari prosiding resmi NeurIPS 2025. Relevan persis ke titik lemah lapis konformal proyek (65 hari mencakup pergeseran kerja/libur dan celah non-wear malam) — operasi kode murni, murah, tidak menyentuh pagar.

**2.12 Deteksi anomali konformal adaptif (IBM Granite TSFM, 2026) [C12] — KANDIDAT BERSYARAT (→ SI-68).** Skor anomali dinyatakan sebagai nilai-p konformal (tingkat alarm palsu yang bisa dibaca awam) dengan bobot adaptif; post-hoc, agnostik-model. Terverifikasi dari abstrak arXiv; angka rinci per-dataset tidak diverifikasi. Garis merah proyek: implementasi paper membungkus prediktor ramalan — di sini pembungkus hanya sah di atas **baseline deskriptif deterministik milik proyek sendiri**, bukan residual ramalan.

**2.13 "Keberagaman kalibrasi mengalahkan ukuran kalibrasi" (2026) [C13] — KANDIDAT PROSEDUR, PRIORITAS TINGGI (→ SI-67).** Ablasi terkontrol atas 200 set kalibrasi acak: lebar dukungan (keragaman) distribusi skor menjelaskan sampai 85% varians cakupan vs 2% untuk jumlah kejadian langka; pemilih pemaksimal-keberagaman satu-satunya strategi yang menaikkan cakupan horizon panjang (67,8% → 81,4%). Terverifikasi sebagian dari abstrak arXiv; domain ujinya ramalan resesi makro — transfernya prinsip statistik, bukan bukti domain. Untuk n=65 hari proyek tidak bisa menambah n, tetapi bisa **memilih** hari kalibrasi paling beragam (campur kerja/libur, latihan/istirahat, malam lengkap/non-wear) alih-alih 30 hari terakhir apa adanya. Kandidat termurah di seluruh riset: murni prosedur kode, terukur sebelum–sesudah dari cakupan empiris.

### Tema 4 — Pembelajaran personal skala kecil

**2.14 TabPFN v2 (Nature, Jan 2025) [C14] — KANDIDAT #1 UJI BAYANGAN (→ SI-66).** Model fondasi *tabular*: dilatih pada jutaan dataset sintetis agar dalam satu forward pass belajar dari tabel kecil (≤10.000 baris, 500 fitur), menangani nilai hilang & pencilan, menghasilkan embedding dan estimasi ketidakpastian bergaya Bayesian; mengungguli ensemble ter-tuning 4 jam dalam 2,8 detik (klasifikasi). Terverifikasi dari teks penuh Nature/PMC. Rezim datanya — n kecil, tabular, CPU, detik-an — persis tabel harian proyek (65 baris × fitur terhitung-kode). Pagar tetap penuh: hanya tugas deskriptif/klasifikasi keadaan yang terdefinisi gerbang, bukan peramalan hari esok, bukan label diagnosis; wajib head-to-head melawan model kaca EBM (yang sudah diuji proyek) + pembanding sederhana dengan kriteria kesepakatan yang dinyatakan sebelum jalan — kriteria yang sama yang dulu menggugurkan MOMENT-small secara jujur (0,4968 vs ambang 0,50).

**2.15 Bayesian hierarkis personal pada wearable (EMBC 2025) [C15] — PANTAU → kandidat metode setelah verifikasi primer (→ SI-71).** Partial pooling (baseline tiap orang "meminjam kekuatan" dari pola yang lebih luas) mengalahkan regresi umum pada data aktigrafi longitudinal nyata (56 pasien, 74±27 hari per orang — skala mirip 65 hari proyek): kesalahan 1,42 vs 2,03. **Status: hanya klaim sekunder** — terbaca dari salinan PDF di layanan bibliografi, halaman resmi IEEE tidak dibuka; angkanya tidak dikutip sebagai fakta. Adaptasi jujur untuk proyek satu-orang: populasi hierarkis diganti struktur dalam-diri — partial pooling antar-*jenis hari* (kerja, latihan, akhir pekan) atau antar-jendela waktu — semua tetap kode statistik transparan berbentuk interval.

---

## Bagian 3 — Peta kompetitor (klaim vs diketahui)

### 3.1 Garmin — pembanding kandang sendiri
- **Klaim:** Connect+ (27 Mar 2025) membawa "Active Intelligence" — wawasan AI personal pagi/pasca-latihan/malam [C17]; Nutrition Tracking (CES, Jan 2026) dengan pengenalan makanan dari foto AI dan target kalori dinamis [C18]; gelang CIRQA (Jul 2026) tanpa langganan untuk metrik inti.
- **Diketahui:** Training Readiness mempublikasikan 6 inputnya (tidur, recovery time, HRV status, acute load, riwayat tidur & stres) tetapi **bobotnya tidak**; Body Battery & Stres dari Firstbeat (prinsip diterbitkan 2014, rumus komposit tidak). Telaah independen menilai isi Active Intelligence kebanyakan mengulang angka yang sudah tampil. Dial et al. 2025: HRV nokturnal Garmin concordance 0,87 / MAPE 10,52% vs chest strap — di bawah Oura/WHOOP [C19]. Race Predictor adalah peramalan eksplisit. Connect+ $6,99/bln; skor inti tetap gratis.
- **Celah kejujuran:** skor tanpa bobot; label "AI" tanpa pengungkapan model/evaluasi/sitasi (tidak ada pemeriksa angka/arah); peramalan disajikan sebagai angka tunggal tanpa selang kepercayaan.

### 3.2 Whoop
- **Klaim:** WHOOP 5.0/MG + Healthspan (Mei 2025): "WHOOP Age" & "Pace of Aging" dari 9 metrik; Heart Screener ECG "medical-grade"; "Blood Pressure Insights" harian dari pergelangan; WHOOP Coach berbasis LLM (OpenAI); Advanced Labs 65 biomarker [C20].
- **Diketahui:** Healthspan menerbitkan white paper metode (pemetaan metrik → hazard ratio literatur → tahun) — **pengungkapan terbaik di kelasnya**, tetapi bobot final tidak ditemukan dan validasi WHOOP Age yang terbit adalah survei internal member, bukan validasi peer-review usia biologis. ECG benar FDA-cleared untuk AFib; **Blood Pressure Insights bukan FDA-cleared** (estimasi dari sensor optik + wajib kalibrasi manset, beta).
- **Celah kejujuran — kasus paling serius di peta ini:** **surat peringatan FDA 14 Jul 2025** menilai Blood Pressure Insights alat medis yang dipasarkan tanpa izin; WHOOP menolak mematikan fitur; FDA menutup peringatan baru Juni 2026 setelah fitur & label dimodifikasi mengikuti panduan general-wellness [C21]. Bahasa "usia biologis" memakai ekstrapolasi populasi sebagai angka personal tanpa selang kepercayaan. Perangkat mati tanpa membership ($199–359/thn + Labs ekstra).

### 3.3 Oura
- **Klaim:** Oura Advisor (penuh 31 Mar 2025) "AI-powered health coach" berbasis LLM [C22]; model LLM proprietari pertama untuk kesehatan perempuan (Feb 2026, "clinically grounded", di-host di infrastruktur sendiri) [C23]; Symptom Radar → Health Radar (Mei 2026): peringatan dini penyakit pernapasan, "Blood Pressure Signals", gangguan napas malam [C24]; Cumulative Stress (Okt 2025) dari 5 faktor yang dinamai [C25].
- **Diketahui:** validasi *sinyal* Oura terkuat di kelasnya (PWV vs rujukan r=0,83 studi internal; akurasi HRV terbaik di Dial 2025 [C19]) — tetapi **rumus Readiness/Resilience/Cumulative Stress/Cardiovascular Age tidak dipublikasikan**, dan RCT yang mengevaluasi manfaat Advisor masih berjalan saat fitur dipasarkan. Oura sendiri mencantumkan disclaimer tegas bahwa Health Radar "bukan untuk mendiagnosis… dan tidak memberi nasihat medis", sambil mengejar FDA clearance untuk fitur tekanan darah — pengakuan implisit bahwa klaim semacam itu butuh izin.
- **Celah kejujuran:** bahasa deteksi dini ("sebelum gejala terasa", "early intervention") berjalan jauh di depan label wellness-nya sendiri di halaman yang sama; "clinically grounded" tanpa publikasi evaluasi akurasi/halusinasi; prediksi jendela siklus diperluas 12 bulan tanpa tampilan ketidakpastian. Membership $5,99/bln praktis wajib.

### 3.4 Coros
- **Klaim:** COROS MCP (Mei 2026) — merek wearable besar pertama yang menghubungkan data atlet langsung ke AI eksternal (Claude/ChatGPT) via Model Context Protocol [C26]; EvoLab gratis di semua jam, dipromosikan eksplisit sebagai anti-langganan.
- **Diketahui:** MCP awalnya read-only, 15 endpoint dalam 5 kategori, dengan **daftar data yang dibagikan diterbitkan jelas** (nilai plus transparansi); tidak mengekspos GPS detail/HR per-detik pada awalnya. Dokumentasi EvoLab menerbitkan definisi operasional + zona ambang (mis. Intensity Trend: Excessive ≥150%, Optimized 100–149%) — keterbukaan definisi terbaik di sisi jam lari — tetapi rumus Training Load per aktivitas & model Race Predictor tidak dibuka; COROS sendiri mendokumentasikan Recovery-nya **tidak** memasukkan tidur & stres [C27]. Write-access MCP (AI menulis rencana ke kalender) hanya terverifikasi dari sumber sekunder — ditandai hati-hati.
- **Celah kejujuran:** MCP memindahkan beban kejujuran ke LLM eksternal — **tidak ada pemeriksa angka/arah/sitasi atas jawaban Claude/ChatGPT**; mutu jawaban = mutu LLM pengguna, risiko interpretasi keliru sepenuhnya di pengguna. Race Predictor tetap peramalan angka tunggal. Biaya AI dialihkan (±$20/bln langganan LLM pengguna).

### 3.5 Polar
- **Klaim:** Polar Loop (Sep 2025): gelang tanpa layar, **tanpa langganan**, semua fitur sejak hari pertama [C28]; platform Grit X2 dengan Nightly Recharge, Sleep Plus Stages, Training Load Pro, Recovery Pro, FitSpark.
- **Diketahui:** **tidak ditemukan coach LLM/AI generatif apa pun di sumber resmi Polar 2025–2026** — satu-satunya merek di peta ini yang tidak memasarkan AI generatif (dinyatakan sebagai temuan negatif riset, bukan kepastian mutlak). Dokumentasi Nightly Recharge membuka konstruksi paling rinci di kelas skor malam (sleep charge + ANS charge dari HR/HRV/laju napas ±4 jam pertama tidur, dibandingkan baseline personal 28 hari) — tetapi rumus bobotnya tetap tertutup, dan akurasi HRV Polar adalah yang terlemah pada Dial 2025 (concordance 0,82, MAPE 16,32%) [C19][C28].
- **Celah kejujuran:** paling konservatif dalam bahasa (jarang bahasa diagnosis/peramalan jauh) — celahnya bukan klaim berlebih melainkan presisi sinyal yang tertinggal di balik skor yang tampak presisi. Tanpa langganan sama sekali.

### 3.6 Suunto
- **Klaim:** Suunto Coach AI (2025, beta): rencana latihan "AI-powered" yang dipersonalisasi; ZoneSense "pengukuran intensitas nyata pertama di dunia" [C29].
- **Diketahui:** ZoneSense memakai DDFA (Dynamical Detrended Fluctuation Analysis) atas interval R-R dengan ambang pergeseran indeks **−0,2/−0,5 dari baseline personal yang diterbitkan Suunto sendiri**, dan paper dasarnya peer-review terbuka (Kanniainen et al. 2023) — termasuk studi lanjutan 2025 oleh kelompok yang sama yang menunjukkan batasnya sendiri (deviasi rerata ±10 bpm dari ambang laktat). Ini satu-satunya klaim inti kompetitor yang **bisa difalsifikasi dari paper terbuka**. Sebaliknya Suunto Coach AI adalah kotak hitam berlabel beta (Recovery State menggabungkan 4 input tanpa bobot). ZoneSense menuntut chest strap beat-to-beat — sensor optik dinyatakan tidak cukup oleh Suunto sendiri.
- **Celah kejujuran:** kontras internal (ZoneSense sangat terbuka vs Coach AI tertutup); angka akurasi ±10 bpm tidak muncul di halaman produk. Tanpa langganan.

### 3.7 Tabel ringkas

| Merek | Fitur AI unggulan 2025–26 | Rumus dibuka? | Validasi skor komposit | Langganan AI | Peramalan? | Bahasa mirip diagnosis? |
|---|---|---|---|---|---|---|
| Garmin | Active Intelligence, Nutrition AI | Input saja, bobot tidak | Tidak ada (level sinyal saja) | Connect+ $69,99/thn | Ya — Race Predictor | Rendah |
| Whoop | Coach LLM, Healthspan Age | Sebagian (white paper), bobot final tidak | Survei internal saja | Wajib total $199–359/thn | Ya — Pace of Aging | **Tinggi** — BP Insights kena surat FDA 2025 |
| Oura | Advisor LLM, Health Radar | Tidak (kontributor saja) | Tidak ada untuk komposit | Membership $69,99/thn praktis wajib | Ya — prediksi siklus 12 bln | **Tinggi** — ditahan disclaimer wellness sendiri |
| Coros | MCP ke Claude/ChatGPT | Definisi & ambang diterbitkan, rumus inti tidak | Tidak ada | $0 (LLM bayar sendiri) | Ya — Race Predictor | Rendah |
| Polar | — (tidak ada LLM terverifikasi) | Input & jendela 28 hari rinci | Tidak ada; HRV terlemah di Dial 2025 | $0 | Minimal | Rendah |
| Suunto | Coach AI (beta), ZoneSense DDFA | **ZoneSense: ya + paper terbuka** | **ZoneSense: ya, termasuk batasnya** | $0 | Rendah | Rendah |

---

## Bagian 4 — Celah kejujuran kompetitor yang sudah menjadi keunggulan sistem ini

1. **Rumus terbuka penuh.** Doherty et al. 2025 [C16]: 14 skor komposit dari 10 produsen — HRV dipakai 86%, RHR 79% — dan **tidak satu pun mengungkap rumus persisnya**. Sistem ini menerbitkan rumus + bobot + ambang setiap skornya (Kesiapan, beban TRIMP, hutang tidur sebagai rentang terukur) di dalam kode dan dokumentasi proyek.
2. **Gerbang sebelum terbit.** Tidak ada kompetitor yang menahan pola dari pengguna sampai lolos selang kepercayaan + koreksi uji berganda + ambang efek; kompetitor menerbitkan skor harian apa pun datanya. Sistem ini menahan 19 dari 30 pola W dan 6 dari 16 pola P pada keadaan terakhir justru karena gerbang itu.
3. **Pemeriksa jawaban AI.** Active Intelligence, WHOOP Coach, Oura Advisor, dan jawaban LLM via COROS MCP semuanya terbit **tanpa** pemeriksa angka/arah/sitasi yang diketahui publik. Sistem ini menjalankan cek-angka v3 (angka + arah hubungan + sitasi terverifikasi, gagal-tertutup) atas setiap klaim chat.
4. **Tanpa peramalan & tanpa bahasa diagnosis.** Race Predictor, Pace of Aging, prediksi siklus 12 bulan, dan deteksi dini penyakit adalah keluaran yang pagar proyek larang secara eksplisit — dan kasus FDA atas WHOOP Blood Pressure Insights [C21] menunjukkan larangan itu bukan paranoia, melainkan batas yang ditegakkan regulator di dunia nyata.
5. **Ketidakpastian ditampilkan sebagai rentang, bukan angka tunggal meyakinkan.** Skor "usia" kompetitor adalah ekstrapolasi populasi tanpa selang kepercayaan; sistem ini menampilkan hutang tidur sebagai rentang terukur dan status pola beserta kekuatan + selang kepercayaannya.

---

## Bagian 5 — Sintesis peluang: usulan terdaftar SI-66 s.d. SI-71

Setiap kandidat dinilai terhadap: data user yang tersedia (65 hari + seri intra-hari 33.961 titik), pagar proyek, standar bukti (head-to-head, ukur sebelum–sesudah, kriteria dinyatakan sebelum jalan), dan biaya/kompleksitas. Tahap pakai/terbit/tampilan dari kandidat model selalu PERLU KEPUTUSAN — yang LANGSUNG hanyalah tahap ukur/bayangan/QA internal.

| Usulan | Isi singkat | Kelas | Tahap pertama | Pemilik |
|---|---|---|---|---|
| **SI-66** | Uji bayangan TabPFN v2 pada tabel harian 65 baris, head-to-head vs EBM + pembanding sederhana | CAMPURAN (bayangan LANGSUNG; pakai PERLU KEPUTUSAN) | Uji bayangan venv terisolasi, kriteria kesepakatan pra-registrasi | Computation + AI Engineer & Insight |
| **SI-67** | Pemilihan set kalibrasi beragam untuk lapis konformal | LANGSUNG | Pengukuran A/B cakupan empiris pada data proyek | Computation |
| **SI-68** | Lapis konformal tahan-geser (pembobotan OT + nilai-p adaptif di atas baseline deskriptif sendiri) | CAMPURAN (bayangan LANGSUNG; resmi = wilayah tahap pakai SI-44) | Uji bayangan cakupan saat jendela bergeser | Computation + AI Engineer & Insight |
| **SI-69** | TimeRCD: verifikasi bobot/lisensi → uji bayangan anomali intra-hari vs matrix profile | CAMPURAN (verifikasi+bayangan LANGSUNG bersyarat; terbit PERLU KEPUTUSAN) | Verifikasi ketersediaan bobot & lisensi dari sumber primer | System R&D + Computation |
| **SI-70** | Rubrik mutu narasi chat + daftar uji regresi pertanyaan jangka panjang | LANGSUNG | Susun rubrik per jenis jawaban + daftar uji, nilai otomatis atas jawaban contoh | AI Chat Guardrails + AI Engineer & Insight |
| **SI-71** | Partial pooling antar-jenis-hari untuk baseline personal | CAMPURAN (verifikasi+bayangan LANGSUNG; ganti baseline resmi PERLU KEPUTUSAN, satu paket penilaian dengan SI-56) | Verifikasi primer paper EMBC 2025 | Computation + AI Engineer & Insight |

Detail tiap usulan (isi penuh, syarat pagar, upaya) tercatat di registri IMPROVEMENT_PROPOSALS.md pada ronde yang sama.

**Yang dinilai sudah tercakup (tanpa nomor baru):** pemindaian deviasi pernapasan malam bergaya Symptom Radar adalah materi keluarga pola yang sudah bisa diusulkan siklus wawasan lewat mesin pola P/W yang ada (data respirasi tidur memang tersimpan); pola COROS MCP dicatat sebagai bukti penguat prasyarat gerbang SI-59 (gerbang keputusan paket jalur API) — membuka data ke LLM tanpa pemeriksa adalah pola yang ditolak, bukan ditiru; pelajaran keterbukaan daftar endpoint MCP dicatat sebagai nilai positif yang sudah setara dengan disiplin konteks terhitung proyek.

---

## Bagian 6 — Vonis negatif tegas (tidak diusulkan)

1. **Chronos-2, Moirai 2.0, TimesFM 2.5, Toto 2.0 sebagai model** — peramalan murni; pagar tidak ditawar benchmark [C1][C2][C3][C5].
2. **JETS sebagai model** — tugas hilir prediksi diagnosis + bobot tak terverifikasi [C10].
3. **DDFA ala ZoneSense untuk intensitas latihan** — menuntut interval R-R sejati beat-to-beat; API Garmin Personal proyek hanya menyediakan sampel detak jantung, bukan interval R-R — pagar data, bukan pagar selera [C29].
4. **Skor "usia" komposit** (WHOOP Age, Cardiovascular Age, Fitness Age) — kotak hitam + ekstrapolasi populasi disajikan sebagai angka personal tanpa selang kepercayaan [C16][C20].
5. **Estimasi tekanan darah dari sensor optik** — preseden surat peringatan FDA 2025 [C21]; wilayah diagnosis/klinis, di luar pagar.
6. **Klaim deteksi dini penyakit** (bahasa "sebelum gejala terasa") — bahasa diagnosis terselubung; radar proyek tetap deskriptif terkalibrasi (SI-38/SI-44), tidak pernah diagnostik.
7. **Pelatih/penjawab LLM kompetitor sebagai pola adopsi** (WHOOP Coach, Oura Advisor, Suunto Coach AI, Active Intelligence) — kotak hitam tanpa pemeriksa yang diketahui; satu-satunya jalur model bahasa yang sah di proyek ini tetap di dalam harness + pemeriksa (wilayah SI-59 s.d. SI-62).
8. **Garmin Nutrition AI / pencatatan makanan foto** — di luar cakupan data & janji sistem; tidak ada basis data makanan terverifikasi di proyek [C18].
9. **COROS MCP mentah** (data dibuka ke LLM umum tanpa gerbang pemeriksa) — ditolak sebagai pola [C26].
10. **Langganan sebagai gerbang fitur analitik** — bukan keputusan teknis melainkan posisi produk yang berlawanan dengan arah proyek (sistem personal milik user, tanpa paywall atas datanya sendiri).
11. **Menyerahkan seri mentah ke LLM untuk bernalar** — dibantah terukur oleh HEARTS [C7] dan AskWearables [C9].

---

## Bagian 7 — Irama riset ini

User menetapkan 2026-12-04 10:55 WIB: riset perkembangan AI & kompetitor berjalan **berkala 2x sebulan (cukup)**, di samping riset literatur yang sudah berjalan. Irama dicatat di docs/AGENDA_RISET_BERKELANJUTAN.md Bagian 5 sebagai irama kerja tercatat — **bukan jadwal otomatis** (salinan tidak punya cron; pemicu tetap peristiwa/permintaan). Pelaksanaan perdana: ronde ini, 2026-12-04. Siklus berikutnya menilai delta sejak dokumen ini (rilis model & fitur baru saja), bukan mengulang peta penuh.

---

## Registri sumber ronde ini [C]

- [C1] Chronos-2 — arXiv:2510.15821 (abstrak terverifikasi).
- [C2] Moirai 2.0 — arXiv:2511.11698 (abstrak terverifikasi; lisensi bobot tidak terverifikasi).
- [C3] TimesFM — repositori resmi google-research/timesfm (catatan rilis 2.5 & XReg terverifikasi).
- [C4] TimeRCD — arXiv:2509.21190 (abstrak terverifikasi; bobot/kode tidak terverifikasi).
- [C5] Toto 2.0 — blog resmi Datadog + arXiv:2605.20119 + kartu model Hugging Face (terverifikasi).
- [C6] HealthBench — halaman resmi OpenAI (terverifikasi).
- [C7] HEARTS — arXiv:2603.06638 (temuan kualitatif terverifikasi dari abstrak; angka rinci per-model sekunder).
- [C8] LifeAgentBench/LifeAgent — arXiv:2601.13880 (abstrak terverifikasi).
- [C9] AskWearables — arXiv:2611.36646 (abstrak + pendahuluan terverifikasi).
- [C10] JETS — blog resmi Empirical Health + poster lokakarya (provenance lemah; bobot tidak terverifikasi).
- [C11] Konformal non-exchangeable via optimal transport — prosiding resmi NeurIPS 2025 (terverifikasi).
- [C12] Deteksi anomali konformal adaptif IBM Granite TSFM — arXiv:2604.20122 (abstrak terverifikasi; angka rinci tidak diverifikasi).
- [C13] Keberagaman kalibrasi — arXiv:2608.21591 (abstrak terverifikasi sebagian; domain uji makro, bukan kesehatan).
- [C14] TabPFN v2 — Nature 637:319–326 (2025), teks penuh PMC11711098 (terverifikasi).
- [C15] Bayesian hierarkis wearable EMBC 2025 — salinan PDF via BibBase/Mendeley (**tidak terverifikasi dari penerbit primer IEEE**).
- [C16] Doherty et al. 2025, Translational Exercise Biomedicine, DOI 10.1515/teb-2025-0001 (katalog 14 skor/10 produsen; dibaca juga lewat ringkasan sekunder paceline.fit & sahha.ai).
- [C17] Garmin — rilis resmi Connect+ & Active Intelligence, garmin.com/newsroom (27 Mar 2025).
- [C18] Garmin Nutrition Tracking CES 2026 — Engadget & Android Authority (liputan demo; akurasi porsi dikritik dalam demo).
- [C19] Dial et al. 2025 — validasi HRV nokturnal lintas perangkat vs Polar H10 (dirujuk via blocks.zone/science/ref-1251).
- [C20] Whoop — rilis WHOOP 5.0/MG & Healthspan (insider.fitt.co; whoop.com/thelocker) + white paper Healthspan 2025.
- [C21] Surat peringatan FDA atas WHOOP Blood Pressure Insights (14 Jul 2025) & penutupan Jun 2026 — kronologi researchupon.com & okara.ai (sumber sekunder atas dokumen regulator).
- [C22] Oura Advisor — Android Authority & 9to5Google (rilis penuh 31 Mar 2025).
- [C23] Oura LLM proprietari kesehatan perempuan — Business Wire (24 Feb 2026) & TechCrunch.
- [C24] Oura Health Radar — blog resmi ouraring.com.
- [C25] Oura Cumulative Stress — TechCrunch (20 Okt 2025).
- [C26] COROS MCP — Android Authority & the5krunner (Mei 2026); write-access hanya sumber sekunder (ralpu.sk).
- [C27] COROS EvoLab — dokumentasi dukungan resmi support.coros.com (definisi & ambang diterbitkan).
- [C28] Polar — rilis resmi Polar Loop (polar.com media room, Sep 2025) + dokumentasi dukungan Nightly Recharge (support.polar.com).
- [C29] Suunto — rilis resmi Suunto Coach AI & ZoneSense (suunto.com) + Kanniainen et al. 2023, Front. Physiol., DOI 10.3389/fphys.2023.1299104.

**Yang tegas tidak terverifikasi ronde ini:** lisensi bobot Moirai 2.0; ketersediaan bobot/kode TimeRCD; ketersediaan bobot JETS; angka rinci per-model HEARTS; paper EMBC 2025 [C15] dari penerbit resmi; write-access COROS MCP; akurasi kuantitatif Active Intelligence & Suunto Coach AI (tidak ada evaluasi terpublikasi dari perusahaan maupun independen); adanya LLM coach apa pun di Polar (tidak ditemukan di sumber resmi — temuan negatif, bukan kepastian).

---

Amplop pesan resmi ronde ini (**MSG-GBG-20261204-015**, jenis LEARNING_SHARE + PROPOSAL, dari System R&D + AI Engineer & Insight + Computation ke semua agen rancangan) terarsip terstruktur di kepala dokumen ini.
