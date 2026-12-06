# Verifikasi Sumber Primer SI-69 (TimeRCD) & SI-71 (Partial Pooling + Tiga Klaim)

```
MSG-GBG-20261204-019
DARI: System R&D (agen riset & pengembangan sistem) + Verification Gate
      (agen gerbang verifikasi)
KE: Muse (agen induk, koordinator akhir); semua agen rancangan
JENIS: SOLUTION_OFFER + RECOMMENDATION (hasil ronde verifikasi)
TOPIK: Verifikasi primer SI-69 & SI-71 (perintah user 2026-12-04 11:38 WIB)
PRIORITAS: Normal
BUKTI: dokumen ini; substrat bayangan docs/learning/TIMERCD_BAYANGAN.json;
       modul uji docs/research/UJI_SI69_TIMERCD_BAYANGAN.py
TINDAK LANJUT: pencatatan pusat (DECISIONS/CHANGELOG/registri) oleh
       koordinator; tidak ada penerbitan sinyal apa pun dari ronde ini
BATAS TANGGAPAN: siklus kerja berikutnya
```

**Tanggal:** 2026-12-04 · **Wilayah:** salinan `garmin_base_graph` (produksi tidak disentuh) · **Sifat ronde:** verifikasi dari sumber primer (makalah, repositori resmi, kartu model, metadata penerbit) + satu uji bayangan bersyarat yang syaratnya dinyatakan sebelum jalan. Tidak ada berkas proyek lain yang diubah; berkas terlarang-sunting tidak disentuh.

> Glosarium singkat (penyebutan pertama): **TimeRCD** = model fondasi deteksi anomali deret waktu yang menilai keserasian satu jendela terhadap konteks sekitarnya. **Matrix profile** = metode proyek yang sudah ada (SI-45, uji bayangan profil bentuk intra-hari) yang mencari segmen 30 menit yang bentuknya paling tidak biasa dalam satu hari. **Partial pooling** (penggabungan sebagian) = cara statistik di mana kelompok kecil "meminjam kekuatan" dari kelompok besar agar taksirannya tidak liar. **Spearman** = ukuran kesepakatan peringkat (1 = peringkat sama persis, 0 = tak berhubungan). **Venv** = lingkungan Python terisolasi. **Zero-shot** = model dipakai apa adanya tanpa dilatih ulang pada data kita.

---

## Ringkasan vonis

| Butir | Vonis |
|---|---|
| SI-69 (a) kode publik | **Terverifikasi** |
| SI-69 (b) bobot publik & dapat diunduh | **Terverifikasi** (terbukti oleh unduhan nyata) |
| SI-69 (c) lisensi kode & bobot | **Terverifikasi** — keduanya Apache-2.0 (lisensi terbuka yang membolehkan pemakaian personal berkelanjutan) |
| SI-69 (d) layak CPU proyek | **Terverifikasi** — 37,1 juta parameter, bobot 148 MB |
| SI-69 uji bayangan vs matrix profile | **GUGUR** pada kriteria yang dinyatakan sebelum jalan (kesepakatan peringkat −0,13, jauh di bawah ambang 0,50) — model **tidak diadopsi**; kecepatan CPU-nya justru sangat baik (total 18,8 detik) |
| SI-71 (a) makalah EMBC 2025 [C15] | **Terverifikasi** — keberadaan, tempat terbit, penulis, dan seluruh angka klaim cocok dengan abstrak versi penerbit |
| SI-71 (b1) HEARTS [C7] | **Terverifikasi** dari abstrak makalahnya sendiri |
| SI-71 (b2) AskWearables +14 poin [C9] | **Terverifikasi** dari abstrak makalahnya sendiri, termasuk syarat dan peringatan yang diakui penulisnya |
| SI-71 (b3) Doherty dkk. 2025 [C16] | **Terverifikasi** — kalimat kuncinya adalah kalimat abstrak makalah itu sendiri |

---

## TUGAS 1 — SI-69 TimeRCD (arXiv:2509.21190)

Makalah: *Towards Foundation Models for Zero-Shot Time Series Anomaly Detection: Leveraging Synthetic Data and Relative Context Discrepancy* — Tian Lan, Hao Duong Le, Jinbo Li, Wenjun He, Meng Wang, Chenghao Liu, Chen Zhang (Tsinghua University + Huawei). Catatan versi yang perlu diketahui: riwayat arXiv memuat satu versi yang sempat **ditarik** (v4, Mei 2026) lalu diterbitkan ulang (v5–v6); repositori resmi menyatakan makalah **diterima di ICML 2026** (konferensi pembelajaran mesin utama). Klaim "mengungguli model fondasi lain pada sebagian besar pengaturan zero-shot di benchmarknya" adalah klaim makalah, terverifikasi sebagai isi abstrak — bukan penilaian proyek.

### (a) Kode publik? — TERVERIFIKASI

- Bukti: abstrak makalah sendiri memuat catatan kaki tautan kode; halaman repositori GitHub resmi terbaca publik (43 commit, bukan arsip, dibuat 2025-10-01).
- URL: https://arxiv.org/abs/2509.21190 · https://github.com/thu-sail-lab/Time-RCD
- Kutipan (abstrak arXiv HTML): *"Code is available at https://github.com/thu-sail-lab/Time-RCD."*

### (b) Bobot publik & benar-benar dapat diunduh? — TERVERIFIKASI

- Bukti daftar: repositori model resmi di Hugging Face (lembaga penyimpan model terbuka) bersifat publik tanpa gerbang, memuat `model.safetensors` 148 MB, `checkpoints.zip` 1,26 GB, dan folder `best_model/`; kartu modelnya menyatakan repositori itu *"hosts the checkpoints used by the official Time-RCD GitHub project"* dan bahwa checkpoint *"downloaded from Hugging Face automatically on first use"*.
- Bukti unduh nyata (ronde ini): berkas bobot univariat terunduh utuh ke mesin proyek — `model.safetensors` **148.240.612 byte**, sidik SHA-256 diawali `0ee52a69b6f242d8`. Jadi "dapat diunduh" bukan lagi klaim daftar, melainkan terbukti.
- URL: https://huggingface.co/thu-sail-lab/Time-RCD · https://huggingface.co/thu-sail-lab/Time-RCD/tree/main

### (c) Lisensi kode dan lisensi bobot (terpisah)? — TERVERIFIKASI, keduanya Apache-2.0

- **Kode:** metadata repositori GitHub resmi menyatakan *"License: Apache License 2.0 (Apache-2.0)"*, dan berkas `LICENSE` ada di akar repo.
- **Bobot:** berkas `LICENSE` (10.784 byte) berada **di dalam repositori model yang sama** dengan berkas bobotnya. Halaman berkas itu tidak terbaca lewat penjelajah web ronde ini (penolakan 429 dari Hugging Face), jadi teksnya dibaca dari **salinan unduhan lokal** pada langkah pemasangan: baris pertamanya *"Apache License — Version 2.0, January 2004"*. Tidak ditemukan lisensi lain, gerbang akses, atau syarat tambahan apa pun.
- Implikasi: Apache-2.0 membolehkan pemakaian, penyalinan, dan pengubahan untuk pemakaian personal berkelanjutan proyek. Syarat lisensi SI-69 **bersih**.

### (d) Layak jalan di CPU proyek? — TERVERIFIKASI

- Bukti konfigurasi resmi (`config.json` di repo bobot): Transformer 8 lapis, lebar internal (d_model) 512, 8 kepala perhatian, potongan (patch) 16, angka presisi float32, jendela kerja 5.000 titik. Halaman organisasi Hugging Face mencatat ukuran model **37,1 juta parameter**; hitungan parameter saat model dimuat ronde ini: **37.056.387** — cocok.
- Bukti jalan nyata: lihat hasil uji bayangan di bawah (muat 4,8 detik; seluruh inferensi 13,8 detik; ingatan puncak 580 MB pada mesin proyek yang hanya CPU).
- Implikasi: argumen "model fondasi pasti terlalu berat" gugur untuk model kelas ini — sejalan dengan pelajaran Toto 2.0 pada riset induk.

### Uji bayangan (hanya jalan karena (a)–(d) semua bersih)

**Kriteria dinyatakan sebelum jalan** (tertulis di kepala modul uji, disiplin yang sama dengan uji bayangan SI-47 yang menggugurkan MOMENT-small):

- **K1 Waktu:** total muat + inferensi seluruh hari ≤ 900 detik di CPU.
- **K2 Kesepakatan hari:** Spearman antara skor hari TimeRCD (rerata skor titik maksimum atas jendela 15 titik, menyamai panjang subsekuens SI-45) dan skor diskord (segmen paling tidak biasa) matrix profile per hari ≥ 0,50.
- **K3 (deskriptif):** apakah hari acuan matrix profile — **2026-10-13, jendela 08:58–09:26, skor 4,07** — juga menonjol bagi TimeRCD.

**Pelaksanaan:** venv terisolasi `~/workspace/tools/timercd-venv` (pola proyek); modul `docs/research/UJI_SI69_TIMERCD_BAYANGAN.py`; substrat `docs/learning/TIMERCD_BAYANGAN.json`. Data: seri detak `hr_series` pada `history.db` salinan — **64 hari / 33.766 titik dinilai** (total tabel 33.961 titik; selisihnya adalah hari berjalan yang tidak ada di substrat acuan SI-45). Model dipakai zero-shot per hari kalender, tanpa pelatihan apa pun.

**Hasil angka:**

| Ukuran | Hasil | Kriteria | Vonis |
|---|---|---|---|
| Waktu total (muat 4,8 dtk + inferensi 13,8 dtk) | **18,8 detik** | ≤ 900 dtk | K1 **LOLOS telak** |
| Ingatan puncak | 580 MB | muat di mesin proyek | aman |
| Spearman peringkat hari vs matrix profile | **−0,13** (p = 0,32) | ≥ 0,50 | K2 **GAGAL** |
| Peringkat 2026-10-13 menurut TimeRCD | **38 dari 64** | deskriptif | tidak menonjol |
| Jendela teratas TimeRCD pada 2026-10-13 | 20:06–20:34 | acuan 08:58–09:26 | tidak tumpang tindih |

**Vonis bayangan: GUGUR.** Tiga hari teratas TimeRCD (2026-10-16, 2026-10-08, 2026-11-13) semuanya ber skor jenuh ≈ 1,00 dengan jendela teratas sore hari (17:22–17:58); 10 dari 64 hari berskor hari ≥ 0,99 dan nilai tengah skor hari 0,86 — skor model **jenuh di dekat langit-langit** sehingga peringkat harinya nyaris tak membedakan. Jendela teratas lintas hari mengelompok pada pukul 05–07 (13+11 hari) dan 17–19 — pola yang masuk akal dibaca sebagai **peralihan keadaan** (bangun pagi, mulai aktivitas, jam dilepas malam hari sesuai pola pakai user), bukan kelangkaan bentuk segmen di dalam hari seperti yang diukur matrix profile. Kedua alat mengukur "tidak biasa" yang berbeda, dan pada data user keduanya tidak sepakat sama sekali.

**Implikasi bagi proyek:** TimeRCD **tidak diadopsi** dalam bentuk apa pun (tidak menjadi sinyal calon radar, tidak menggantikan matrix profile). Yang bertahan dari ronde ini: (1) bukti bahwa model fondasi anomali kelas ±37 juta parameter berjalan sangat ringan di CPU proyek — pintu uji bayangan model sekelas tetap terbuka secara teknis; (2) matrix profile SI-45 tetap satu-satunya penanda bentuk intra-hari proyek, dengan statusnya yang lama (bayangan, penerbitan tetap PERLU KEPUTUSAN + kalibrasi SI-44/SI-38). Penilaian ulang TimeRCD hanya layak lewat ronde/keputusan baru, misalnya bila definisi tugasnya diubah dari kesepakatan-hari menjadi deteksi peralihan keadaan — itu usulan baru, bukan kelanjutan otomatis ronde ini.

---

## TUGAS 2a — SI-71: makalah EMBC 2025 [C15]

Makalahnya kini teridentifikasi penuh: **"Personalized Estimation of Fatigue in Endometriosis Using Wrist-Worn Actigraphy Data and Hierarchical Bayesian Modeling"** (taksiran kelelahan personal pada endometriosis dari data aktigrafi pergelangan dengan pemodelan Bayesian hierarkis), DOI **10.1109/EMBC58623.2025.11253432**.

| Elemen | Status | Bukti |
|---|---|---|
| Keberadaan | **Terverifikasi** | Rekaman DOI di OpenAlex (W4416963386, tipe conference-paper); teks PDF versi penerbit memuat penanda ©2025 IEEE dan ISBN 979-8-3315-8618-8; rekaman PubMed (indeks pustaka medis nasional AS) PMID 41336543 mencantumkan DOI yang sama |
| Tempat terbit (venue) | **Terverifikasi** | Konferensi tahunan ke-47 IEEE Engineering in Medicine and Biology Society (EMBC 2025); kepala PDF: *"2025 47th Annual International Conference of the IEEE Engineering in Medicine and Biology Society (EMBC)"*; 7 halaman (hlm. 1–7) |
| Penulis | **Terverifikasi** | Katherine Edgley, Andrew W. Horne, Philippa T. K. Saunders, Athanasios Tsanas (University of Edinburgh) — sama di OpenAlex dan di PDF |
| 56 pasien | **Terverifikasi** | Abstrak (OpenAlex = abstrak kiriman penerbit, dan PDF penerbit, kata per kata sama): *"longitudinal actigraphy data from 56 endometriosis patients"* |
| 74±27 hari per orang | **Terverifikasi** | *"(74.0 +/- 27.0 days per patient)"*, dari maks. tiga siklus 4–6 minggu; 46 dari 56 punya data cukup untuk validasi (>20 hari) |
| Galat 1,42 vs 2,03 | **Terverifikasi** | *"average participant mean absolute error of 1.42, compared to 2.03 using the generalized linear regression model"* — galat mutlak rata-rata (MAE, mean absolute error) taksiran skor kelelahan Brief Fatigue Inventory (skala 0–10); korelasi Pearson rata-rata 0,33 |

- URL bukti: https://doi.org/10.1109/EMBC58623.2025.11253432 · https://openalex.org/W4416963386 · salinan PDF versi penerbit via BibBase/Mendeley (tautan persis di registri pencarian ronde ini).
- **Batas bukti yang dinyatakan jujur:** halaman IEEE Xplore (penerbit primer) sendiri tidak berhasil dibuka langsung ronde ini; verifikasi bertumpu pada teks PDF versi penerbit itu sendiri + dua indeks primer terdekat (OpenAlex dan PubMed) yang ketiganya sepakat kata per kata. Angka-angka di atas dengan demikian **boleh dikutip sebagai fakta** dengan sitasi DOI ini.
- **Dua nuansa penting sebelum angka ini dipakai proyek:** (1) angka 1,42 adalah model Bayesian **yang dipersonalisasi** (data dasar tiap orang ikut dilatih, validasi tinggalkan-satu-peserta) melawan regresi umum yang tidak melihat data orang itu — jadi yang terbukti adalah paket "populasi + data diri", bukan uji lepas-pasang partial pooling murni; (2) tugas makalah adalah menaksir **kelelahan pada pasien endometriosis**, bukan membuat garis dasar (baseline) metrik — pemindahan prinsipnya ke baseline antar-jenis-hari proyek (inti SI-71) tetap analogi yang harus dibuktikan pada data proyek sendiri lewat uji bayangan, bukan fakta bawaan makalah.

## TUGAS 2b — Tiga klaim vendor/riset

### (1) HEARTS [C7] — pemahaman deret waktu mentah oleh model bahasa — TERVERIFIKASI

- Makalah: *HEARTS: Benchmarking LLM Reasoning on Health Time Series*, arXiv:2603.06638 (diajukan 25 Feb 2026) — Sirui Li, Shuhan Xiao, Mihir Joshi, Ahmed Metwally, Daniel McDuff, Wei Wang, Yuzhe Yang (UCLA + Google Research); versi konferensinya terbit di prosiding ICML 2026 (PMLR 306:71383–71433).
- Isi terverifikasi dari abstrak makalahnya sendiri: tolok ukur ini menggabungkan *"16 real-world datasets across 12 health domains and 20 signal modalities"* dan *"110 tasks grouped into four core capabilities: Perception, Inference, Generation, and Deduction"*, menilai 14 model bahasa terdepan pada >20 ribu sampel uji. Temuannya persis seperti klaim proyek: *"LLMs substantially underperform specialized models, and their performance is only weakly related to general reasoning scores."* Abstrak menambahkan tiga temuan yang belum tercatat di registri proyek: model bahasa *"often rely on simple heuristics and struggle with multi-step temporal reasoning"*, kinerjanya menurun saat kerumitan waktu naik, dan *"scaling alone is insufficient"*.
- Catatan versi: abstrak resmi (arXiv v1 dan prosiding) menyebut **14** model dinilai; teks penuh versi konferensi menyebut **16** — perbedaan antarversi dari sumber primer yang sama; klaim intinya tidak berubah. Angka rinci per-model tetap **tidak** dikutip (tidak diverifikasi butir per butir ronde ini), sesuai kehati-hatian registri induk.
- URL: https://arxiv.org/abs/2603.06638v1 · https://proceedings.mlr.press/v306/li26hr.html
- **Implikasi:** bukti arsitektur proyek (kode menghitung, model bahasa hanya menceritakan paket terhitung) kini terverifikasi penuh dari makalahnya — vonis negatif induk #11 ("menyerahkan seri mentah ke model bahasa untuk bernalar") berdiri di atas sumber primer.

### (2) AskWearables [C9] — +14 poin konteks terhitung — TERVERIFIKASI, termasuk peringatannya

- Makalah: *AskWearables: Computed, Minimum-Necessary Context for AI Agents over Personal Wearable Data*, arXiv:2611.36646 (diajukan 26 Nov 2026) — Sai Varun Kodathala, Prashanth Pollishetty, Jaylen Cargill.
- Angka dan syaratnya terverifikasi dari abstrak makalahnya sendiri: pada **100 pertanyaan berkebenaran-diketahui** atas **kohort sintetis**, **9 model**, model perantara dan agen ditahan tetap: *"Pooled accuracy was 14 points higher with AskWearables than with raw context (95% interval 10 to 18)"*. Desainnya persis klaim proyek: perencana model bahasa *"that never sees the stored record turns each question into a typed query over tested code"*, gerbang kebijakan melepas tingkat data terkasar yang diizinkan, agen menerima paket pendek bertanda terima.
- **Peringatan yang diakui makalahnya sendiri (wajib ikut dikutip bila +14 dikutip):**
  1. Keunggulan menyusut menjadi *"about 7"* poin bila run konteks-mentah yang mentok batas keluaran dan satu pertanyaan tren yang acuannya kebetulan sama dengan aturan broker dikeluarkan dari hitungan.
  2. Pada tolok ukur PHIA (Personal Health Insights Agent, tolok ukur agen wawasan kesehatan personal), broker menolak 84% pertanyaan di luar cakupan (konteks mentah 48%) **tetapi kurang akurat pada pertanyaan yang bisa dijawab: 50% lawan 56%**.
  3. Sesudah dua langkah perbaikan yang didaftarkan sebelumnya (pra-registrasi), broker yang diterbitkan menyamai konteks mentah pada pertanyaan baru versi kata-kata aslinya (55% lawan 55%, enam model berbobot terbuka) **tetapi tidak pada label PHIA (40% lawan 47%)**.
  4. Kebocoran privasinya 1 dari 300 run (konteks mentah 55,0%, alat terbuka 23,7%) — dan satu-satunya kebocoran itu berupa **angka karangan model**, bukan data yang dilepas gerbang.
- URL: https://arxiv.org/abs/2611.36646 · teks penuh: https://arxiv.org/html/2611.36646
- **Implikasi:** angka +14 poin kini boleh dikutip sebagai fakta **dengan paket peringatannya** — terutama bahwa keunggulan itu terukur pada kohort sintetis dan menyusut menjadi ±7 poin pada hitungan yang lebih ketat. Desain proyek (paket konteks terhitung + pemeriksa) tetap searah dengan desain yang menang di makalah ini; tidak ada perubahan arah yang diusulkan.

### (3) Doherty dkk. 2025 [C16] — skor komposit — TERVERIFIKASI

- Makalah: *Readiness, recovery, and strain: an evaluation of composite health scores in consumer wearables*, Translational Exercise Biomedicine 2025;2:128–144, DOI 10.1515/teb-2025-0001 — Cailbhe Doherty, Maximus Baldwin, Rory Lambe, David Burke, Marco Altini. Jurnalnya akses terbuka penuh (status "diamond" di OpenAlex, W4409291946).
- Klaim proyek terverifikasi **kata per kata dari abstrak makalahnya sendiri**: sesudah mengatalogkan *"14 CHS across 10 major wearable manufacturers"* (CHS = composite health scores, skor kesehatan gabungan), penulis menyatakan: *"None of the manufacturers disclosed their exact algorithmic formulas, and few provided empirical validation or peer-reviewed evidence supporting the accuracy or clinical relevance of their scores."* Masukan tersering juga cocok dengan registri induk: HRV (variabilitas detak jantung) 86%, detak istirahat 79%, aktivitas fisik 71%, durasi tidur 71% — disertai perbedaan besar antarprodusen dalam jendela pengumpulan data, pembobotan, dan metode penskoran.
- Batas bukti: halaman penerbit De Gruyter tidak terbaca langsung ronde ini (penolakan 405); verifikasi bertumpu pada abstrak resmi makalah sebagaimana tersimpan di OpenAlex (metadata + abstrak kiriman penerbit) — isi abstrak adalah teks makalah itu sendiri, dan empat ringkasan independen yang ditemukan pencarian sepakat pada angka dan kalimat yang sama.
- URL: https://doi.org/10.1515/teb-2025-0001 · https://openalex.org/W4409291946
- **Implikasi:** keunggulan struktural proyek #1 di dokumen induk ("rumus terbuka penuh") kini berpijak pada sumber primer terverifikasi, bukan lagi ringkasan sekunder. Tidak ada perubahan yang diusulkan.
- **Catatan tambahan (sesuai perintah, tanpa mengarang):** dalam pencarian ronde ini **tidak ditemukan** klaim skor komposit "kesehatan mental" yang terpisah dari vendor mana pun di dalam katalog Doherty. Yang paling dekat adalah skor-skor stres (WHOOP Stress Monitor, Coros Daily Stress) dan Withings Health Improvement Score — keduanya sudah termasuk dalam 14 skor terkatalog. Bila kelak muncul klaim komposit kesehatan mental dari vendor, ia berada di luar katalog 2025 ini dan perlu verifikasi tersendiri.

---

## Penutup & serah terima ke koordinator

1. **SI-69:** verifikasi primer **lolos penuh** (kode + bobot + lisensi Apache-2.0 + ringan di CPU), tetapi **uji bayangan GUGUR** pada kriteria pra-registrasi (Spearman −0,13 < 0,50; hari acuan peringkat 38/64). Rekomendasi Verification Gate: catat vonis gugur ini apa adanya (pola yang sama dengan SI-47), TimeRCD tidak diadopsi, tidak ada sinyal baru yang diterbitkan.
2. **SI-71 tahap verifikasi: SELESAI.** Makalah EMBC 2025 [C15] terverifikasi penuh dan angkanya (56 pasien; 74,0±27,0 hari; galat 1,42 vs 2,03) kini boleh dikutip dengan sitasi DOI 10.1109/EMBC58623.2025.11253432 — dengan dua nuansa metodis di §2a yang wajib menyertai pemakaiannya. Tahap berikutnya (uji bayangan partial pooling antar-jenis-hari, satu paket dengan SI-56) adalah pekerjaan ronde tersendiri.
3. **Tiga klaim [C7][C9][C16]:** semuanya terverifikasi dari sumber primer; tidak ada angka proyek yang perlu dikoreksi. Satu-satunya koreksi kecil untuk registri induk: AskWearables sebaiknya selalu dikutip bersama peringatan penulisnya (keunggulan ±7 poin pada hitungan ketat; akurasi PHIA pada subset terjawab lebih rendah).
4. **Berkas ronde ini:** dokumen ini; modul uji `docs/research/UJI_SI69_TIMERCD_BAYANGAN.py`; substrat `docs/learning/TIMERCD_BAYANGAN.json`; venv `~/workspace/tools/timercd-venv` (dapat dihapus koordinator bila vonis gugur diterima — bobot tetap dapat diunduh ulang dari sumber resmi). Berkas terlarang-sunting (DECISIONS, CHANGELOG, IMPROVEMENT_PROPOSALS, RUN_LOG, INDEKS_PESAN) tidak disentuh; `learning_cycle.py` tidak dijalankan — pencatatan pusat oleh koordinator.

*Penanggung jawab: System R&D (pemilik riset/verifikasi sumber) + Verification Gate (pemilik gerbang kriteria bayangan). Pelaksana: pekerja riset di bawah piagam kedua agen tersebut. Delegasi: user → Muse agen induk (koordinator) → agen rancangan pemilik.*
...[truncated 5805 chars]