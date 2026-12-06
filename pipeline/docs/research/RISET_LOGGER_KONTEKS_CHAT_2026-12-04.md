MSG-GBG-20261204-018
DARI: system-rnd (System R&D, pemimpin riset) bersama ai-engineer-insight, ai-chat-guardrails, computation, frontend-qa-uiux
KE: orchestrator, user (lewat laporan agen induk)
JENIS: PROPOSAL + LEARNING_SHARE
TOPIK: Riset ide user Logger Konteks Otomatis Universal di chat AI — taksonomi 10 kelas, disiplin konfirmasi berjenjang, vonis bobot pengaruh AI, usulan SI-72 s.d. SI-75
PRIORITAS: normal
BUKTI: dokumen ini (keadaan life_events terhitung langsung dari history.db = 0 baris; sumber luar [L1]–[L14])
TINDAK LANJUT: SI-39 + SI-48 + SI-72 dinilai user sebagai satu paket; SI-73 dapat berjalan sebagai pengukuran internal
BATAS TANGGAPAN: keputusan user atas paket

# Riset Ide User — Logger Konteks Otomatis Universal di Chat AI ("Basis Data Persepsi")

- **Tanggal:** 2026-12-04. **Perintah:** user, 2026-12-04 11:27 WIB.
- **Penanggung jawab:** System R&D (agen riset & pengembangan sistem — pemimpin riset), bersama AI Engineer & Insight (agen penemu pola & wawasan — pemakaian korelasi), AI Chat Guardrails (agen pagar keamanan chat — perilaku chat & lantai fakta), Computation (agen perhitungan — jalur masuk ke hitungan pola), Frontend QA (agen penjamin mutu tampilan — pengalaman pemakaian di permukaan chat). Koordinator akhir: Muse agen induk.
- **Pesan ronde:** MSG-GBG-20261204-018. **Keputusan pencatatan:** D163-G (keputusan proyek nomor 163). **Entri jurnal perubahan:** Entri 98-G.
- **Sifat ronde:** RISET + PENDAFTARAN USULAN saja. Tidak ada yang dibangun, tidak ada kode/skema/konfigurasi yang diubah, produksi tidak disentuh.

## 0. Bunyi ide user (parafrase setia)

Sebuah logger (pencatat) otomatis universal di dalam chat AI yang mengerti konteks. User memasukkan konteks hari ini dalam teks bebas — contoh dari user sendiri: *"hari ini aku radang tenggorokan, agak pusing, lemas, badan hangat"*; *"hari ini aku bepergian keluar kota dengan perjalanan darat selama X jam dari jam sekian sampai sekian"*; dan use case lain. AI menganalisis teks itu, menyaring dan mengklasifikasikan otomatis entri itu masuk kelas apa, menilai apakah kemungkinan berbobot berpengaruh ke data atau tidak dan bagaimana pengaruhnya. Hasilnya tersimpan sebagai **basis data persepsi user sendiri** (data non-Garmin) yang kelak dapat dipakai AI untuk mengkorelasikan konteks persepsi kondisi user dengan data terukur.

## 1. Keadaan proyek yang dipetakan dulu (bukti dari kode & basis data, 2026-12-04)

1. **Simpanan konteks sudah ada dan bentuknya sehat.** Tabel `life_events` di history.db (basis data riwayat) adalah fondasi pencatatan konteks harian yang tidak dimiliki Garmin. Skemanya: `id, tanggal, tipe_event, label, nilai_angka, catatan, kecualikan_baseline, sumber, created_at`. Penulisan hanya lewat modul `life_events.py` (CLI tervalidasi; tipe wajib salah satu preset di config, nilai berskala wajib di dalam rentang, tanggal wajib tanggal kalender nyata). Space meminta agen menjalankan CLI itu — pola permintaan agen yang sama seperti Pengaturan.
2. **Preset yang sudah ada (9, dari config, satu sumber kebenaran):** `sakit`, `perjalanan`, `tenis_malam`, `kafein_sore`, `makan_larut`, `kerja_larut`, `tidur_siang`, `perasaan_pagi` (skala 1–5), `catatan_bebas`. Preset `sakit` ber-default `kecualikan_baseline = 1`.
3. **Mesin baseline sudah menghormati simpanan ini:** `baselines.py` mengecualikan tanggal ber-entri `kecualikan_baseline = 1` dari jendela baseline 28 hari. Artinya satu entri "sakit" yang salah kelas bukan sekadar catatan kotor — ia **mengubah baseline** (mengeluarkan satu hari dari jendela). Ini fakta penentu disiplin konfirmasi di Bagian 3.
4. **Simpanannya terbukti KOSONG: 0 baris** (dihitung langsung dari history.db ronde ini). Pengukuran SI-38 (kalibrasi radar anomali — pengukuran seberapa sering peringatan radar muncul dan diikuti kejadian tercatat) menemukan ikutan jurnal 0 dari 16 hari peringatan, sehingga kalibrasi ikutan radar **belum dapat dinilai** sampai sekarang. Modul konteks hidup M6 (`konteks_hidup.py`, jurnal pengecualian blueprint) sudah menghitung kandidat pulih dari `life_events` dan sudah punya pemicu catatan pengecualian (HRV jauh di bawah kebiasaan atau stres jauh di atas kebiasaan, tanpa sesi beban tinggi hari itu) dengan saran tag ["Kerjaan padat", "Begadang", "Makan kemalaman", "Kurang fit"] — tetapi tanpa satu pun entri, semua mesin itu berputar kosong.
5. **Konteks chat sudah membaca simpanan ini:** `build_snapshot.py` membangun blok `lifeEvents` dari tabel yang sama dan `chat_context.py` membaca tipe event per hari — jadi entri yang tersimpan otomatis menjadi bahan ingatan chat, tanpa jalur baru.
6. **Usulan tetangga yang sudah terdaftar:**
   - **SI-39** (label konteks hidup satu-ketuk sesudah hari deviasi) — kelas PERLU KEPUTUSAN, status TERBUKA. Mengusulkan ketuk-satu label (sakit/perjalanan/alkohol/lembur/acara larut/lainnya) sesudah hari deviasi + uji pola bayangan dengan hari berlabel ditandai/disaring. Bukti penguatnya: Alavi dkk. [W9] — koreksi label menaikkan AUC (ukuran ketepatan peringkat model) deteksi 0,725 → 0,777.
   - **SI-48** (ekstraksi label konteks hidup dari jurnal teks bebas dengan konfirmasi user) — kelas PERLU KEPUTUSAN, status TERBUKA. Model **mengusulkan** label dari teks jurnal bebas; label hanya masuk `life_events` sesudah **dikonfirmasi user** — konfirmasi adalah mekanisme pembuktiannya, karena ekstraksi bebas model terbaik hanya ±88% akurat dengan kekokohan ±4% pada evaluasi 17 LLM [A18]; lingkar kritik-revisi diri menaikkan mutu usulan sebelum tampil (F1 0,828→0,911 pada ekstraksi klinis [A19]). Usulan yang ditolak user tercatat sebagai bahan kalibrasi pengusul. Tidak ada tulisan otomatis ke data.
   - **SI-36** (anggaran uji berganda gabungan lintas keluarga pola) — PERLU KEPUTUSAN, TERBUKA: satu keluarga pengendalian positif palsu gabungan per siklus penilaian + catatan jumlah intipan kumulatif per pola.
   - **SI-32** (ukuran sampel efektif, ESS — koreksi jumlah hari yang sungguh bebas) — tahap bayangan SELESAI: hari-hari yang berurutan tidak bebas penuh, jadi jumlah hari efektif lebih kecil dari jumlah hari kalender.
7. **Pagar proyek yang mengikat ide ini:** angka dihitung kode, tidak pernah ditaksir model; gerbang statistik memutuskan terbit; pemeriksa jawaban (cek-angka v3: angka, arah, sitasi) memverifikasi klaim chat; **tanpa diagnosis medis** — catatan gejala adalah konteks persepsi user, bukan diagnosis, dan sistem tidak memberi saran obat; chat tetap pada AI bawaan Muse (keputusan user 2026-12-02) sehingga ekstraksi berjalan di dalam konteks chat yang ada dan teks tidak keluar mesin; anggaran konteks chat ±8.000 token dijaga tes.

**Kesimpulan pemetaan:** ide user bukan membangun simpanan baru — simpanannya sudah ada, tervalidasi, terhubung ke baseline dan ke konteks chat, tetapi kosong karena pintu masuknya (CLI lewat agen, atau label satu-ketuk yang belum dibangun) tidak pernah dipakai dalam keseharian. Yang benar-benar baru dari ide ini ada tiga: (a) **pintu masuk teks bebas lewat chat** dengan klasifikasi otomatis multi-entri, (b) **penilaian "bobot pengaruh" oleh AI**, dan (c) **peruntukan eksplisit sebagai basis data persepsi** yang dikorelasikan ke data terukur. Ketiganya dinilai satu per satu di bawah.

## 2. Pertanyaan 1 — Taksonomi, struktur entri, dan mutu ekstraksi teks bebas Bahasa Indonesia

### 2.1 Taksonomi usulan (10 kelas)

Kelas dirancang menumpang preset yang ada semaksimal mungkin (kolom "Peta" = preset `life_events` yang sudah hidup), supaya taksonomi ini memperluas — bukan mengganti — skema berjalan:

| # | Kelas konteks | Isi khas | Peta ke preset berjalan |
|---|---|---|---|
| 1 | `gejala_badan` — gejala & rasa badan | radang tenggorokan, pusing, lemas, badan hangat, nyeri otot, mual, batuk/pilek, pegal | `sakit` (bila dinyatakan sebagai sakit) + sublabel bebas |
| 2 | `perjalanan` — perjalanan | keluar kota, perjalanan darat/pesawat, jam berangkat–tiba, mudik, dinas | `perjalanan` |
| 3 | `beban_kerja` — beban kerja & lembur | lembur, rapat padat, deadline, kerja sampai larut | `kerja_larut` |
| 4 | `peristiwa_emosi` — peristiwa emosi/stres | konflik, kabar buruk, cemas berat, kabar sangat baik | baru (sublabel bebas) |
| 5 | `konsumsi` — makanan & zat masuk | kafein sore, makan larut, makan berat/pedas, alkohol | `kafein_sore`, `makan_larut` |
| 6 | `obat_suplemen` — obat/suplemen yang diminum | parasetamol, vitamin, melatonin, obat flu | baru — dicatat sebagai fakta "diminum", sistem tidak pernah menyarankan |
| 7 | `lingkungan` — lingkungan yang dirasakan | kamar panas, AC mati, hujan deras, udara buruk, bising | baru |
| 8 | `sosial` — kegiatan sosial | acara larut, tamu menginap, keluarga berkunjung, hajatan | baru |
| 9 | `perilaku_tidur` — perilaku sekitar tidur | begadang, tidur siang panjang, layar sampai larut, tenis malam | `tidur_siang`, `tenis_malam` |
| 10 | `lainnya` — penampung bebas | apa pun yang tidak masuk 1–9 | `catatan_bebas` |

Aturan taksonomi: (i) satu pesan user boleh menghasilkan **banyak entri** (satu per kelas yang benar-benar disebut); (ii) kelas `lainnya` bukan tempat sampah permanen — tema `lainnya` yang berulang adalah kandidat kelas baru yang **ditinjau agen dan diputuskan lewat jalur biasa** (menambah preset = mengubah config = keputusan tercatat), tidak pernah dipromosikan otomatis oleh model; (iii) sublabel selalu kata-kata user sendiri yang diringkas setia (mis. "radang tenggorokan"), bukan istilah medis pengganti — model tidak menerjemahkan keluhan menjadi nama penyakit.

### 2.2 Struktur data per entri

Di atas skema `life_events` berjalan, logger membutuhkan empat tambahan terstruktur (menambah kolom/preset = mengubah skema pemakaian = PERLU KEPUTUSAN, lihat SI-72):

- **Waktu mulai & selesai** (opsional, hanya bila dinyatakan user atau terturunkan persis dari kata-katanya: "dari jam 05.00 sampai 11.00" → mulai 05:00, selesai 11:00; **durasi dihitung kode** dari keduanya, tidak pernah ditaksir model). Tanpa jam yang dinyatakan, entri berlaku sehari penuh pada tanggal acuannya.
- **Intensitas yang dinyatakan user** — kata sifat user disimpan apa adanya ("agak", "lumayan", "parah") dan, hanya bila user sendiri memberi angka/skala, sebagai `nilai_angka`. Model **tidak** mengubah "agak pusing" menjadi angka 2 dari 5 atas tafsirnya sendiri.
- **Teks asli disimpan utuh** di `catatan` — sumber kebenaran untuk audit ekstraksi (Bagian 3) dan untuk membaca ulang konteks persis seperti user menuliskannya. Tanpa teks asli, kesalahan klasifikasi tidak bisa dilacak mundur.
- **Status konfirmasi + asal entri** — `sumber` membedakan pintu masuk (`chat_logger_terkonfirmasi`, `chat_logger_terima_langsung`, `ketuk_satu`, `cli`), dan setiap entri menyimpan apakah ia dikonfirmasi eksplisit atau diterima-dengan-struk (lihat Bagian 3). Ditambah cap waktu pencatatan (`created_at`, sudah ada) dan **jarak catat-ke-kejadian** yang terturunkan darinya (entri ditulis malam ini tentang pagi tadi vs ditulis saat kejadian) — bahan penilaian bias ingatan di Bagian 4.

### 2.3 Mutu ekstraksi: bukti luar + batas jujurnya

- **Langit-langit umum ekstraksi teks bebas oleh model bahasa:** evaluasi 17 LLM [A18] — model terbaik ±88% ketepatan, kekokohan hanya ±4%. Tolok ukur ClinBench [L11] (11 model, ekstraksi klinis terstandar): F1 rata-rata model umum ±0,81–0,83. Studi JMIR 2026 [L11]: pada surat nyata, ketepatan per kasus berkisar **61–94% bergantung kategori** — kategori mudah (obat, nilai lab) tinggi, kategori prosedural/kompleks rendah. Tolok ukur catatan bedah saraf [L11]: F1 **0,95 untuk gejala yang sering muncul** tetapi **0,65–0,68 untuk komplikasi langka**. Polanya konsisten di semua sumber: **mutu ekstraksi bergantung kelas — kelas yang sering dan berfrasa baku hampir selalu benar; kelas langka dan berfrasa samar adalah tempat kesalahan menumpuk.** Ini masalah ganda untuk logger: kelas langka juga yang paling lama mencapai ambang hari untuk diuji korelasinya (Bagian 4).
- **Yang menaikkan mutu secara terbukti:** lingkar kritik-revisi diri sebelum usulan ditampilkan — F1 0,828 → 0,911 pada ekstraksi klinis [A19], dan hasil searah pada kerangka refleksi mendalam [L12] (0,828 → 0,911 pada variabel kategorik onkologi). Mekanisme ini sudah menjadi bahan SI-48 dan dipakai kembali di sini: usulan entri **direvisi-diri dulu**, baru ditampilkan.
- **Batas jujur untuk Bahasa Indonesia campuran:** tidak ditemukan tolok ukur terbit untuk ekstraksi konteks kesehatan personal dari teks bebas Bahasa Indonesia informal. Yang diketahui: tolok ukur IndoNLU [L13] menunjukkan NLP Bahasa Indonesia adalah bidang sumber-daya-rendah; literatur model Bahasa Indonesia [L13] mencatat **alih kode (campur Inggris–Indonesia) dan bahasa gaul sebagai kelemahan yang terdokumentasi** — dan gaya menulis user persis itu ("use case", "radang tenggorokan… agak pusing lemas dan badan hangat", angka jam "05.00", singkatan). Jadi angka ±88% dari [A18] adalah **batas atas yang optimistis**, bukan janji. Konsekuensi desainnya tegas: mutu ekstraksi logger **tidak boleh diasumsikan — wajib diukur pada korpus proyek sendiri** sebelum tingkat otomatisasi apa pun dinaikkan (diusulkan sebagai SI-73, pengukuran internal, kelas LANGSUNG). Kabar baiknya: korpus itu terbentuk gratis — setiap usulan yang dikonfirmasi/ditolak/diperbaiki user adalah pasangan (teks asli → label benar) yang terverifikasi manusia.

## 3. Pertanyaan 2 — Disiplin konfirmasi

Pelajaran SI-48 tetap berlaku penuh: pada mutu ekstraksi ±88% (dan batas Indonesia yang lebih rendah, Bagian 2.3), **simpan-otomatis-tanpa-jejak akan mengotori basis data secara diam-diam** — dan di sistem ini kotorannya mahal: satu entri `sakit` salah kelas mengeluarkan satu hari dari jendela baseline (Bagian 1 butir 3), dan satu entri perjalanan salah tanggal mengotori tumpukan hari pembanding korelasi selama berbulan-bulan sebelum cukup data untuk menyadarinya. Tetapi konfirmasi penuh untuk setiap entri juga punya bukti kegagalannya sendiri: protokol pencatatan gejala yang menuntut [L7] hanya mencapai kepatuhan 44,8% dengan 54% peserta berhenti — **gesekan membunuh pencatatan**, dan basis data yang kosong (keadaan hari ini) adalah bukti lokalnya. Disiplin yang diusulkan karenanya **berjenjang menurut konsekuensi**, bukan seragam:

- **Jenjang 1 — Konfirmasi eksplisit selalu** (kelas berdampak langsung: `gejala_badan`, `obat_suplemen`). Usulan tampil ringkas; user membalas singkat ("ya" / ketuk) atau mengoreksi. Alasan: kelas ini mengubah baseline dan paling rawan salah kelas (Bagian 2.3). Satu balasan pendek adalah harga yang wajar untuk entri yang mengubah hitungan.
- **Jenjang 2 — Simpan dengan struk yang selalu terlihat + koreksi satu kata** (kelas deskriptif: `perjalanan`, `konsumsi`, `lingkungan`, `sosial`, `beban_kerja`, `perilaku_tidur`). Entri tersimpan, tetapi balasan chat **selalu** memuat struk satu baris per entri (kelas + tanggal + jam/durasi) sehingga salah kelas terlihat saat itu juga; user membetulkan dengan bahasa bebas ("bukan perjalanan, itu lembur") dan sistem memperbaiki entri yang sama, bukan menambah entri baru. Struk yang selalu terlihat adalah pengganti konfirmasi yang tidak menambah gesekan — kesalahan tidak pernah *diam-diam*.
- **Jenjang 3 — Tanya dulu, maksimal satu pertanyaan pendek** (teks samar, multi-tafsir, atau keyakinan pengusul rendah). Bila model tidak bisa memutuskan antara dua kelas, ia bertanya satu pertanyaan pilihan singkat — tidak menebak.
- **Aturan penopang:** (a) usulan yang **ditolak** user tetap tercatat (di luar `life_events`, sebagai bahan kalibrasi pengusul — meneruskan aturan SI-48); (b) koreksi dan hapus selalu bisa lewat chat dengan bahasa bebas ("hapus catatan kemarin", "yang tadi salah tanggal") dan berjalan lewat modul `life_events.py` yang sama (modul itu sudah mendukung ubah/hapus tervalidasi); (c) tidak ada entri yang masuk tanpa teks asli tersimpan, supaya setiap entri dapat diaudit mundur; (d) intensitas tidak pernah diisi model (Bagian 2.2).

## 4. Pertanyaan 3 — Gagasan "bobot pengaruh" dari AI: nilai, bahaya, dan jalur yang dapat dibuktikan

### 4.1 Vonis terbelah — dan bagian yang ditolak tegas

Ide user memuat dua hal yang harus dipisahkan:

1. **"Bobot pengaruh" sebagai angka/penilaian yang ditampilkan atau disimpan sebagai fakta → DITOLAK (vonis negatif tegas).** Penilaian awal model tentang "ini kemungkinan berpengaruh" adalah *prior* (dugaan awal) yang tidak terkalibrasi: tidak ada hitungan di belakangnya, tidak ada selang keyakinan, dan model yang sama terbukti hanya ±88% andal bahkan untuk tugas yang lebih mudah (mengklasifikasi). Menampilkannya sebagai angka akan melanggar lantai fakta proyek (angka dihitung kode, tidak pernah ditaksir model) dan menimbulkan dua kerusakan nyata: **jangkar** — user mulai hanya mencatat hal yang kata AI "berbobot", sehingga basis data makin bias; dan **otoritas palsu** — "AI bilang perjalananmu berpengaruh" akan dibaca sebagai temuan, padahal belum ada satu pun hari pembanding dihitung.
2. **"Bobot pengaruh" sebagai prior perangking internal → diterima dan berguna.** Dugaan awal model sah dipakai untuk satu hal: **mengurutkan antrean hipotesis** — pasangan konteks×metrik mana yang dihitung kode lebih dulu ketika data mulai cukup (peran yang sama dengan saringan refleksi SI-43 (saringan refleksi multi-trajektori untuk daftar pendek hipotesis), yang sudah berjalan dan tidak mengubah vonis apa pun). Prior tidak ditampilkan sebagai angka, tidak disimpan sebagai bukti, dan tidak pernah menjadi syarat lolos — ia hanya mengatur giliran. Begitu hitungan kode berjalan, prior dilupakan; yang berbicara hanya hasil gerbang.

### 4.2 Jalur yang dapat dibuktikan (satu-satunya)

Konteks tersimpan menjadi **kandidat peubah penjelas** (peubah = besaran yang diuji hubungannya) dengan perlakuan persis sama seperti pola yang sudah ada:

- Hari berlabel kelas X membentuk dua tumpukan: hari-dengan-X dan hari-tanpa-X. Kode menghitung perbedaan luaran (tidur malam itu / malam sesudahnya, HRV (variabilitas detak jantung), detak istirahat, Body Battery (skor energi tubuh Garmin), langkah esok) antar-tumpukan — bentuk uji yang sama dengan pola kelompok keluarga W yang sudah terbit.
- **Gerbang statistik yang sama yang menghakimi:** selang kepercayaan tidak menyentuh nol, koreksi uji berganda di dalam **anggaran gabungan SI-36** (keluarga uji membesar karena setiap kelas konteks × setiap luaran adalah uji baru — tanpa anggaran gabungan, peluang temuan kebetulan meledak; inilah alasan penerbitan korelasi konteks **wajib menunggu SI-36**), dan **koreksi ESS SI-32** (hari-hari konteks menggumpal — minggu perjalanan, minggu sakit — sehingga hari efektif lebih sedikit dari hari kalender).
- Bahasa hasil selalu **"berkaitan"**, tidak pernah "menyebabkan" (disiplin bahasa kausal proyek): perjalanan berkaitan dengan tidur lebih pendek; bukan perjalanan menyebabkan tidur pendek — karena arah sebab bisa terbalik (rasa tidak enak badan menyebabkan orang mencatat, dan juga menyebabkan metrik buruk) dan perancu tidak terukur selalu ada.

### 4.3 Ambang jujur: kapan satu kelas baru layak dihitung sama sekali

- Preseden komersial memberi lantai kasar: WHOOP [L1] membuka analisis jurnal pada **≥5 hari "ya" + ≥5 hari "tidak" dalam 90 hari**; Oura [L2] menampilkan "penemuan" sesudah tag dipakai **5–40 kali**. Keduanya lantai untuk *perbedaan deskriptif* — dan keduanya, perlu dicatat, **tidak menerbitkan metode statistik atau margin kesalahannya** [L1][L2]. Sistem ini tidak boleh meniru keheningan itu.
- Untuk gerbang proyek (yang menuntut selang tak menyentuh nol + koreksi uji berganda + ESS), ambang kerja yang jujur: satu kelas baru masuk antrean hitung bila punya **≥8–10 hari kejadian dan ≥20 hari pembanding** di jendela yang sama — dan itu pun hanya *layak dihitung*, bukan *akan lolos*. Kelas langka (perjalanan luar kota beberapa kali setahun) secara jujur mungkin butuh **satu tahun lebih** sebelum dapat dihakimi; kelas harian (kafein sore, beban kerja) bisa berbulan-bulan lebih cepat. Menampilkan korelasi di bawah ambang ini — dalam bentuk apa pun, termasuk "indikasi awal" — ditolak: pada tumpukan sekecil itu, perbedaan yang tampak hampir selalu derau.

### 4.4 Risiko bias yang melekat pada basis data persepsi (dan penawarnya)

1. **Bias pencatatan hari buruk.** Logger bersifat pengecualian (dan pemicu M6 memang menembak pada hari deviasi): hari buruk jauh lebih sering dicatat daripada hari biasa. Akibatnya tumpukan "hari dengan konteks" terpilih-miring ke luaran buruk, dan perbandingan naif akan **melebih-lebihkan** keburukan setiap kelas. Penawar: setiap entri menyimpan asal pemicunya (spontan vs ditanya-sistem pada hari deviasi vs ditanya-sistem pada hari biasa); analisis membandingkan sebisa mungkin di dalam paparan pemicu yang sama; dan pemicu pengecualian sebaiknya sesekali juga menanyakan konteks pada hari *biasa* terpilih, supaya ada tumpukan pembanding yang terpapar sama. Tanpa penawar ini, korelasi konteks tidak boleh terbit — hanya boleh jadi bayangan.
2. **Bias ingatan retrospektif.** Laporan mengingat-belakang secara sistematis mencerminkan **hari terburuk**, bukan rata-rata [L5], dan penilaian afek retrospektif dilebih-lebihkan [L6] — gejala yang dicatat malam hari tentang pagi tadi akan terdengar lebih parah daripada saat dialami. Penawar: catat sedekat mungkin dengan kejadian (pintu chat yang selalu terbuka adalah keunggulan desain di sini), simpan jarak catat-ke-kejadian (Bagian 2.2), dan perlakukan entri berjarak jauh sebagai bukti lebih lemah.
3. **Perancu menggumpal.** Hari perjalanan juga hari kurang tidur, makan berbeda, dan layar larut [L1 mencatat peringatan yang sama untuk jurnalnya]. Uji satu-peubah akan mengatasnamakan gabungan itu ke satu kelas. Penawar yang jujur pada ukuran data ini: usulan uji wajib menyebut kelas-kelas yang sering muncul bersamaan, dan hasil dibaca sebagai kaitan gabungan — penyesuaian multi-peubah yang meyakinkan berada **di luar jangkauan jujur** data satu orang pada n (jumlah amatan) sekarang; menyatakannya sebagai sudah teratasi adalah vonis negatif lain (lihat Bagian 7).
4. **Sebab terbalik.** Merasa sakit menyebabkan pencatatan *dan* metrik buruk. Logger tidak dapat memisahkan keduanya; disiplin bahasa "berkaitan" (Bagian 4.2) adalah penawar yang tersedia, dan ia wajib, bukan hiasan.

## 5. Pertanyaan 4 — Preseden & bukti luar; nilai khas basis data PERSEPSI

### 5.1 Preseden komersial & literatur

- **WHOOP Journal** [L1] — preseden komersial paling langsung: kuesioner perilaku ya/tidak harian (140+ perilaku dapat dipilih), laporan korelasi berkala (Penilaian Kinerja Bulanan) membandingkan pemulihan & tidur sesudah hari-dengan vs hari-tanpa perilaku. Aturan bukanya ≥5 ya + ≥5 tidak per 90 hari. WHOOP sendiri menyatakan hasilnya *menggambarkan pola, bukan membuktikan sebab* — dan tidak menerbitkan statistik di belakangnya. Pelajaran untuk proyek: bentuk produknya terbukti diterima pasar; standar buktinya **di bawah** standar proyek ini, jadi yang ditiru adalah bentuk pintunya, bukan cara menyimpulkannya.
- **Oura Tags + Discoveries** [L2][L3] — tag bebas/kustom dengan rincian waktu mulai–selesai dan komentar (struktur yang sejalan dengan Bagian 2.2); "penemuan" personal muncul sesudah tag dipakai 5–40 kali; dan **Smart Tags** [L3]: sistem *menyarankan* tag ketika Skor Tidur menyimpang dari biasanya — preseden langsung untuk pemicu pengecualian M6 proyek + SI-39. Ilmuwan data Oura sendiri memperingatkan [L2]: model mereka tidak memperhitungkan semua peubah, dan faktor yang tidak ditag tidak terlihat — pengakuan yang sama dengan Bagian 4.4 butir 3.
- **Apple Health — Symptoms** [L4] — pencatatan gejala manual dengan tingkat keparahan (Tidak Ada → Berat) dan waktu mulai–selesai, tersimpan rapi sebagai data bertanda waktu — tetapi **tanpa mesin korelasi**: simpanan tanpa analisis. Pelajarannya negatif-positif: struktur entrinya (keparahan + rentang waktu) layak ditiru; nasibnya (data menganggur) adalah yang ingin dihindari ide user — dan yang membedakan ide ini adalah peruntukannya sebagai peubah penjelas.
- **EMA (penilaian ekologis sesaat)** [L5][L6][L7] — literatur pencatatan dekat-kejadian: laporan retrospektif mencerminkan hari terburuk [L5], afek retrospektif dilebih-lebihkan [L6], dan kepatuhan runtuh pada protokol yang menuntut (44,8% kepatuhan, 54% berhenti pada protokol 3× sehari [L7]). Tiga-tiganya menunjuk desain yang sama: **catat lewat percakapan yang sudah dibuka user, sekali, teks bebas, sedekat mungkin dengan kejadian** — persis bentuk ide user — dan jangan menambahkan upacara.
- **N-of-1 (uji satu orang)** [L14] — kerangka metodologis basis data ini: orang yang sama menjadi pembanding dirinya sendiri lintas waktu. Disiplin yang dipinjam: tetapkan luaran utama lebih dulu (pra-registrasi versi ringan — pasangan konteks×luaran yang akan diuji dinyatakan sebelum data cukup, bukan dipilih sesudah melihat hasil), waspadai pengujian banyak metrik sekaligus (memindai 20 metrik menaikkan peluang positif palsu murni di atas 64% — padanan persis alasan SI-36), dan hormati efek terbawa antar-hari (jendela cuci — padanan profil lag (jarak waktu) SI-41).

### 5.2 Nilai khas basis data PERSEPSI: persepsi bukan proksi rusak dari sensor

- Tinjauan sistematis BJSM (Jurnal Kedokteran Olahraga Inggris) atas 56 studi [L8]: ukuran subjektif dan objektif kesejahteraan atlet **umumnya tidak berkorelasi**, dan ukuran subjektif justru **lebih peka dan lebih konsisten** mengikuti perubahan beban daripada ukuran objektif. Persepsi membawa informasi yang tidak dimiliki sensor — ia saluran tersendiri, bukan versi bising dari saluran sensor.
- Disosiasi (keterlepasan dua arah) terdokumentasi dua arah: pada atlet potong berat [L9], stres yang dirasakan kembali normal sesudah timbang badan sementara RMSSD (ukuran HRV) tetap tertekan sampai hari pertandingan — *merasa pulih padahal fisiologi belum*; dan literatur mispersepsi tidur [L10]: kelompok insomnia menilai tidurnya jauh lebih buruk daripada aktigrafi pada tidur objektif yang setara dengan kelompok sehat, tanpa korelasi subjektif–objektif sama sekali — *merasa tidak pulih padahal data baik-baik saja*. Kohort Oura 6 minggu [L10] mengukur besarnya: buku harian meremehkan terbangun malam sebesar 64,9 menit dan melebihkan total tidur 31,3 menit.
- **Konsekuensi desainnya:** kesenjangan persepsi-vs-terukur itu sendiri adalah besaran yang dapat dihitung kode (selisih antara, mis., `perasaan_pagi` 1–5 — preset yang sudah ada — dan kesiapan/HRV pagi terukur, dinyatakan sebagai z (penyimpangan terstandar) masing-masing) dan kelak kelas wawasan deskriptifnya sendiri: "pagi ini kamu merasa jauh lebih buruk daripada yang ditunjukkan datamu" adalah kalimat yang sah, berguna, dan tidak mengklaim apa pun tentang sebab. Inilah nilai yang tidak bisa diberikan data Garmin mana pun — dan alasan basis data persepsi layak ada *bahkan seandainya* korelasi konteksnya lambat matang.

## 6. Pertanyaan 5 — Pengaruh ke sistem

1. **Mesin pola mendapat lapisan peubah yang selama ini hilang.** Hari berlabel konteks memungkinkan uji pola berjalan dibayangkan ulang dengan hari berlabel ditandai/disaring (bentuk bayangan yang sudah diusulkan SI-39): pola yang melemah sesudah hari sakit dikeluarkan adalah pola yang sebagian dijelaskan konteks — pengetahuan yang hari ini tidak dapat dibeli dengan cara apa pun. Radar anomali mendapat bahan kalibrasi ikutannya: SI-38 mencatat ikutan jurnal 0/16 — dengan logger hidup, pertanyaan "peringatan ini diikuti kejadian tercatat apa" akhirnya bisa dijawab.
2. **Baseline menjadi lebih jujur dengan sendirinya.** Setiap entri `gejala_badan` terkonfirmasi yang memetakan ke preset `sakit` mengaktifkan pengecualian baseline yang sudah terpasang (Bagian 1 butir 3) — hari sakit berhenti mengotori "kebiasaanmu".
3. **Ingatan chat menjadi personal secara faktual.** Pertanyaan seperti "terakhir kali aku radang tenggorokan kapan, dan sesudahnya bagaimana tidurku?" menjadi dapat dijawab dari entri terkonfirmasi + data terukur, di belakang pemeriksa cek-angka yang sama. Bentuk ingatan ini — penelusuran riwayat persepsi sendiri — adalah fungsi yang tidak ditawarkan simpanan gejala pasif mana pun [L4].
4. **Anggaran konteks chat adalah kendala nyata.** Konteks baku sudah ±7.950 dari 8.000 token (SI-40 (seleksi konteks relevan-pertanyaan) menyusun ulang, bukan menambah). Karena itu: **teks asli entri TIDAK masuk konteks baku**; yang masuk adalah ringkasan terstruktur terpilih-relevan (kelas + tanggal + hitungan) mengikuti mekanisme SI-40. Teks asli hanya dibaca saat user bertanya tentang catatan itu sendiri.
5. **Penyimpanan & privasi.** Teks bebas kesehatan-bersebelahan (gejala, obat) adalah data paling sensitif di sistem ini. Keadaan yang diusulkan: tersimpan lokal di history.db yang sama (tidak keluar mesin; ekstraksi oleh AI bawaan pada konteks chat yang ada — keputusan user 2026-12-02), tidak masuk laporan PDF (dokumen laporan berkala) dalam bentuk teks asli secara bawaan, dapat dihapus permanen lewat chat, dan tidak pernah dikirim ke API eksternal (penilaian SI-62 (peran narator/API eksternal) sudah menandai teks jurnal bebas sebagai profil data terberat — jalur itu tetap tertutup untuk basis data ini). Retensi: milik user, tanpa kedaluwarsa otomatis; penghapusan adalah hak yang dirancang sejak awal, bukan fitur susulan.
6. **Interaksi dengan jurnal yang ada — vonis: SATU simpanan, banyak pintu.** Membuat tabel persepsi terpisah **ditolak** (vonis negatif, Bagian 7): data konteks sudah tipis; memecahnya ke dua simpanan membuat kedua-duanya di bawah ambang uji selamanya. Bentuk yang diusulkan: `life_events` diperluas (kolom waktu/konfirmasi + preset kelas baru lewat config), dengan pintu masuk: (a) logger chat teks bebas (ide ini), (b) label satu-ketuk SI-39 pada hari deviasi, (c) pemicu pengecualian M6 yang sudah ada sebagai penanya, (d) CLI lama tetap sah. SI-48 (ekstraksi label dari teks jurnal dengan konfirmasi) adalah **sub-kasus** dari ide ini — ruang lingkupnya (teks bebas → label terkonfirmasi) terserap dan diperluas oleh logger (multi-entri per pesan, rentang waktu, disiplin berjenjang, peruntukan korelasi). Rekomendasi pencatatan: SI-39 + SI-48 + usulan payung logger **dinilai user sebagai satu paket**; bila paket disetujui, SI-48 ditandai terserap.

## 7. Vonis negatif tegas (bagian ide yang tidak lolos pagar)

1. **Angka "bobot pengaruh" dari AI ditampilkan/disimpan sebagai fakta → DITOLAK.** Prior tak terkalibrasi bukan angka; melanggar lantai fakta proyek dan mengjangkari perilaku pencatatan user. Yang sah hanya prior perangking internal (Bagian 4.1 butir 2).
2. **Simpan otomatis tanpa konfirmasi/struk untuk kelas gejala & obat → DITOLAK.** Pada mutu ekstraksi terukur (Bagian 2.3), kesalahan kelas yang diam-diam mengubah baseline adalah kerusakan terburuk yang bisa dilakukan fitur ini.
3. **Diagnosis atau saran medis dari catatan gejala** (termasuk menyimpulkan penyakit dari gabungan gejala, atau menyarankan obat/dosis) **→ DITOLAK.** Catatan gejala adalah konteks persepsi; pagar tanpa-diagnosis proyek tidak berubah oleh fitur ini.
4. **Tabel/simpanan persepsi terpisah dari `life_events` → DITOLAK.** Fragmentasi membunuh kelayakan uji kedua simpanan (Bagian 6 butir 6).
5. **Korelasi konteks ditampilkan di bawah ambang hari minimum, dalam label selembut apa pun ("indikasi awal", "sinyal lemah") → DITOLAK.** Pada tumpukan sekecil itu perbedaannya derau (Bagian 4.3).
6. **Klaim penyesuaian multi-peubah ("sesudah mengendalikan X dan Y") pada data satu orang sekarang → DITOLAK sebagai bahasa hasil.** Kendali perancu yang tersedia adalah penandaan/penyaringan hari + disiplin bahasa "berkaitan" (Bagian 4.4).
7. **Ekstraksi teks jurnal lewat API eksternal → DITOLAK untuk jalur ini** (keputusan chat AI bawaan user 2026-12-02; profil data terberat per penilaian SI-62).

## 8. Contoh alur percakapan + entri terstruktur (dari contoh user sendiri)

### Contoh A — gejala (Jenjang 1: konfirmasi eksplisit)

> **User:** Hari ini aku radang tenggorokan, agak pusing, lemas, dan badan hangat.
>
> **AI:** Kucatat sebagai gejala hari ini — sebelum kusimpan, cek dulu ya:
> • **Gejala badan:** radang tenggorokan, pusing, lemas, badan hangat (kamu bilang "agak" — kusimpan sebagai rasa ringan–sedang persis kata-katamu, tanpa kuubah jadi angka)
> Simpan? Balas "ya", atau beri tahu yang salah.
>
> **User:** Ya.
>
> **AI:** Tersimpan. Hari ini kutandai sebagai hari sakit, jadi tidak ikut mengotori baseline kebiasaanmu. Istirahat cukup ya — kalau besok masih berlanjut, catat lagi supaya rangkaian harinya terbaca.

Entri terstruktur hasil klasifikasi (satu entri, empat sublabel):

| Field | Isi |
|---|---|
| tanggal | 2026-12-04 |
| kelas / tipe_event | `gejala_badan` → preset `sakit` |
| label (sublabel) | radang tenggorokan; pusing; lemas; badan hangat |
| intensitas dinyatakan | "agak" (kata user, bukan angka model) |
| nilai_angka | — (user tidak memberi skala) |
| waktu mulai/selesai | — (tidak dinyatakan; berlaku sehari) |
| catatan (teks asli) | "Hari ini aku radang tenggorokan, agak pusing, lemas, dan badan hangat." |
| kecualikan_baseline | 1 (warisan preset `sakit`) |
| sumber / status | `chat_logger` / terkonfirmasi eksplisit (Jenjang 1) |

### Contoh B — perjalanan (Jenjang 2: simpan dengan struk)

> **User:** Hari ini aku bepergian keluar kota, perjalanan darat 6 jam, dari jam 05.00 sampai 11.00.
>
> **AI:** Tersimpan: **Perjalanan darat keluar kota — 05.00–11.00 (6 jam, kuhitung dari jam yang kamu sebut)**. Kalau ada yang salah, bilang saja, kubetulkan.

Entri terstruktur:

| Field | Isi |
|---|---|
| tanggal | 2026-12-04 |
| kelas / tipe_event | `perjalanan` → preset `perjalanan` |
| label | perjalanan darat keluar kota |
| waktu mulai / selesai | 05:00 / 11:00 (dinyatakan user) |
| durasi | 6 jam — **dihitung kode** dari mulai–selesai, cocok dengan yang user sebut |
| catatan (teks asli) | "Hari ini aku bepergian keluar kota, perjalanan darat 6 jam, dari jam 05.00 sampai 11.00." |
| kecualikan_baseline | 0 |
| sumber / status | `chat_logger` / diterima-dengan-struk (Jenjang 2) |

Catatan desain: bila durasi hitungan kode berbeda dari durasi yang user sebut ("6 jam" vs 05.00–11.30), selisih itu **ditanyakan**, tidak dipilih diam-diam — contoh kecil dari prinsip yang sama: angka dari kode, kata dari user, konflik ditampilkan.

### Contoh C — satu pesan, dua entri + satu pertanyaan (Jenjang 3)

> **User:** Semalam lembur sampai jam 1, sempat ngopi jam 9 malam, terus agak susah tidur.
>
> **AI:** Kucatat dua hal: **lembur sampai 01.00** dan **kafein malam (21.00)** — keduanya sudah kusimpan dengan struk ini. Satu yang belum jelas: "agak susah tidur" — mau kucatat sebagai gejala malam ini juga, atau itu cuma cerita penutup?
>
> *(User menjawab; entri ketiga hanya lahir dari jawaban itu.)*

## 9. Usulan terdaftar (SI-72 s.d. SI-75)

Ringkasan — rincian resmi di `docs/learning/IMPROVEMENT_PROPOSALS.md`:

- **SI-72 — Logger Konteks Persepsi di chat AI (payung ide ini).** Kelas: **PERLU KEPUTUSAN** (menyentuh skema pemakaian `life_events` — kolom waktu/status konfirmasi + preset kelas baru di config — dan janji tampilan chat). Menyerap ruang lingkup SI-48; dinilai satu paket dengan SI-39. Tahap: (1) desain taksonomi & disiplin (dokumen ini = bahan tahap 1); (2) pintu chat + penulisan tervalidasi lewat modul yang ada; (3) permukaan lihat/koreksi/hapus di Space + koreksi lewat chat.
- **SI-73 — Korpus uji & pengukuran mutu ekstraksi teks bebas Bahasa Indonesia campuran.** Kelas: **LANGSUNG** (pengukuran internal murni; korpus dari contoh uji buatan + pasangan teks→label terkonfirmasi yang terkumpul dari pemakaian; ambang lulus dinyatakan sebelum pengukuran: mis. ketepatan kelas berdampak-baseline ≥90% dan ketepatan rentang waktu ≥95% sebagai syarat menaikkan jenjang otomatisasi apa pun).
- **SI-74 — Konteks terkonfirmasi sebagai peubah penjelas bayangan di mesin pola.** Kelas: **CAMPURAN** — hitung bayangan **LANGSUNG bersyarat data** (kelas mencapai ambang ≥8–10 hari kejadian + ≥20 hari pembanding, Bagian 4.3); segala terbit/tampil **PERLU KEPUTUSAN** dan wajib menunggu **SI-36** (anggaran uji gabungan) diputuskan, dengan koreksi **SI-32** (ESS) diterapkan.
- **SI-75 — Indeks kesenjangan persepsi-vs-terukur (bayangan deskriptif).** Kelas: **CAMPURAN** — hitung bayangan **LANGSUNG** (memakai `perasaan_pagi` + entri gejala begitu tersedia; selisih z persepsi vs z terukur per hari, tanpa klaim sebab); tampil **PERLU KEPUTUSAN**.

## 10. Registri sumber ronde ini [L]

Status verifikasi: **primer** = teks/sumber resmi atau paper yang teks hasilnya terbaca pada ronde ini; **sekunder** = ringkasan pihak ketiga atas sumber resmi; rujukan [A]/[W] adalah registri riset proyek terdahulu yang sudah terverifikasi pada rondenya.

- **[L1]** WHOOP Journal — aturan buka analisis ≥5 "ya" + ≥5 "tidak" per 90 hari; laporan korelasi Penilaian Kinerja Bulanan; WHOOP tidak menerbitkan statistik/margin kesalahan; peringatan perancu menggumpal (hari alkohol = hari begadang). Sumber: ringkasan Pulse/Portlabs atas halaman bantuan resmi WHOOP + audit fitur WHOOP (GitHub, rob-stout/train). Status: **sekunder atas sumber resmi**.
- **[L2]** Oura — Discoveries (blog resmi ouraring.com): penemuan personal sesudah tag dipakai 5–40 kali; peringatan ilmuwan data Oura bahwa model tidak memperhitungkan semua peubah dan faktor tak bertag tak terlihat. Status: **primer (resmi)**.
- **[L3]** Oura — Smart Tags & tag kustom dengan rincian waktu/komentar (blog resmi ouraring.com). Status: **primer (resmi)**.
- **[L4]** Apple Health — Symptoms: pencatatan gejala manual, tingkat keparahan Tidak Ada→Berat, waktu mulai–selesai; tanpa mesin korelasi. Sumber: panduan pengguna pihak ketiga atas dokumentasi Apple (umatechnology, eztoolset, idownloadblog). Status: **sekunder**.
- **[L5]** Schuler dkk. 2021, *Assessment* 28(1):238–247 (DOI 10.1177/1073191119869826): laporan retrospektif gejala paling mencerminkan **hari terburuk**, bukan rata-rata; gejala berfluktuasi dalam hitungan jam (EMA 3×/hari, 7 hari, N=202). Status: **primer (abstrak penerbit)**.
- **[L6]** Colombo dkk. 2019 (MindCare/LNCS 288): afek retrospektif dilebih-lebihkan vs EMA; bias diperberat gejala depresi ringan (n=47, 2 minggu). Status: **primer (teks prosiding)**.
- **[L7]** JMIR Formative Research 2026 (e79612): kepatuhan EMA nyeri 44,8%, atrisi 54% pada protokol 3×/hari selama 29 hari (n=211 lansia) — bukti beban protokol membunuh pencatatan. Status: **primer (abstrak jurnal)**.
- **[L8]** Saw, Main & Gastin 2016, *British Journal of Sports Medicine* 50(5):281–291 (PMID 26423706): tinjauan sistematis 56 studi — ukuran subjektif & objektif umumnya **tidak berkorelasi**; subjektif lebih peka/konsisten terhadap perubahan beban. Status: **primer (abstrak PubMed)**.
- **[L9]** Karababa dkk. 2026, *Frontiers in Psychology* (10.3389/fpsyg.2026.1762659): disosiasi — stres dirasakan pulih sesudah timbang badan, RMSSD tetap tertekan sampai hari tanding (kickboxing, n=12 vs 13). Status: **primer (teks penuh)**.
- **[L10]** Mispersepsi keadaan tidur: *Scientific Reports* 2024 (s41598-024-64355-3) — kelompok insomnia menilai tidur jauh lebih buruk pada tidur objektif setara, korelasi subjektif–objektif absen; kohort Oura 6 minggu (Research Square 2026, pra-terbit) — buku harian meremehkan terbangun 64,9 menit, melebihkan total tidur 31,3 menit. Status: **primer** (yang kedua **pra-terbit**, ditandai).
- **[L11]** Mutu ekstraksi LLM bergantung kelas: ClinBench (NeurIPS 2025, Datasets & Benchmarks) — F1 rata-rata model umum ±0,81–0,83 pada ekstraksi klinis; Eryılmaz dkk. 2026, *JMIR* 28:e92413 — ketepatan per kasus pada surat nyata 61,3–93,0% bergantung kategori; tolok ukur catatan bedah saraf (MDPI 2026) — F1 0,95 gejala pramembedah vs 0,65–0,68 komplikasi pascaoperasi. Status: **primer**.
- **[L12]** Penalaran reflektif mendalam untuk ekstraksi terstruktur (arXiv 2603.20435): kritik-revisi berulang menaikkan F1 kategorik 0,828 → 0,911 — searah dan menopang [A19] registri proyek. Status: **primer (pra-terbit)**.
- **[L13]** NLP Bahasa Indonesia: Wilie dkk. 2020, IndoNLU (arXiv 2009.05387) — tolok ukur 12 tugas, bidang sumber-daya-rendah; NusaBERT (arXiv 2403.01817) — alih kode & keragaman bahasa dicatat sebagai kerumitan terdokumentasi model Bahasa Indonesia. Status: **primer**.
- **[L14]** Metodologi N-of-1: Guyatt (McMaster, akhir 1980-an) — orang yang sama sebagai pembanding dirinya lintas waktu; disiplin turunan: tetapkan luaran utama lebih dulu, memindai 20 metrik tanpa pra-registrasi menaikkan peluang positif palsu murni >64%, hormati efek terbawa/jendela cuci antar-periode. Sumber: CASRAI & panduan metodologi N-of-1. Status: **sekunder atas literatur metodologi**.
- Rujukan registri terdahulu (sudah terverifikasi pada rondenya, tidak diulang di sini): **[A18]** evaluasi ekstraksi 17 LLM (terbaik ±88%, kekokohan ±4%); **[A19]** kritik-revisi diri ekstraksi klinis (F1 0,828→0,911); **[W9]** Alavi dkk. — koreksi label konteks menaikkan AUC deteksi 0,725 → 0,777.
