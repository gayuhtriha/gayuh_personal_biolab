MSG-GBG-20261204-020
DARI: computation (agen perhitungan) + ai-engineer-insight (agen penemu pola & wawasan)
KE: orchestrator, user (lewat laporan agen induk)
JENIS: LEARNING_SHARE + RECOMMENDATION (status usulan)
TOPIK: Hasil uji bayangan SI-66 TabPFN v2 — GUGUR menurut kriteria pra-registrasi (menang 1 dari 4 tugas; runtime 1.463,8 detik > batas 1.200 detik); EBM (model kaca proyek) pembanding terbaik pada 3 dari 4 tugas
PRIORITAS: normal
BUKTI: docs/research/UJI_SI66_TABPFN_2026-12-04.md; docs/learning/TABPFN_BAYANGAN.json; modul tabpfn_bayangan.py (kriteria terbeku di kode sebelum jalan; angka direproduksi identik pada tiga eksekusi)
TINDAK LANJUT: SI-66 diusulkan ditutup DITOLAK pada tahap bayangan; tidak ada tahap pakai yang diajukan; penilaian ulang hanya bila data jauh lebih panjang atau versi terbukti jauh lebih cepat di CPU
BATAS TANGGAPAN: pencatatan D165-G ronde ini

MSG-GBG-20261204-021
DARI: computation (agen perhitungan) + verification-gate (agen gerbang verifikasi)
KE: orchestrator, user (lewat laporan agen induk)
JENIS: LEARNING_SHARE + RECOMMENDATION (status usulan)
TOPIK: Hasil pengukuran SI-67 (set kalibrasi beragam TIDAK TERBUKTI LEBIH BAIK: cakupan kronologis 90,91% vs beragam 97,73% vs acak 94,59% pada target 90%) + uji bayangan SI-68 (tidak ada varian tahan-geser memegang 90% pada jendela bergeser; Desember & lintas-rezim 75%)
PRIORITAS: normal
BUKTI: docs/research/UJI_SI67_SI68_KONFORMAL_2026-12-04.md; docs/learning/KONFORMAL_KERAGAMAN_BAYANGAN.json; docs/learning/KONFORMAL_GESER_BAYANGAN.json; modul konformal_geser_bayangan.py (determinisme terverifikasi: hash substrat identik pada jalan ulang)
TINDAK LANJUT: pemakaian hasil ukur apa pun tetap wilayah tahap pakai SI-44 (keputusan user); jendela pendek 14 hari tercatat sebagai varian terdekat ke target untuk bahan penilaian SI-44 kelak
BATAS TANGGAPAN: pencatatan D165-G ronde ini

MSG-GBG-20261204-022
DARI: system-rnd (System R&D, agen riset & pengembangan sistem) + verification-gate (agen gerbang verifikasi)
KE: orchestrator, user (lewat laporan agen induk)
JENIS: LEARNING_SHARE + RECOMMENDATION (status usulan)
TOPIK: Verifikasi primer SI-69 TimeRCD (keempat syarat bersih: kode+bobot publik, Apache-2.0, layak CPU, unduhan nyata 148 MB) tetapi uji bayangan GUGUR (kesepakatan Spearman −0,13 vs ambang 0,50) → tidak diadopsi; SI-71 tahap verifikasi selesai: makalah EMBC 2025 [C15] terverifikasi penuh + tiga klaim (HEARTS, AskWearables +14 poin beserta peringatannya, Doherty) terverifikasi dari sumber primer
PRIORITAS: normal
BUKTI: docs/research/VERIFIKASI_SI69_SI71_2026-12-04.md; docs/learning/TIMERCD_BAYANGAN.json; docs/research/UJI_SI69_TIMERCD_BAYANGAN.py
TINDAK LANJUT: matrix profile (SI-45) tetap penanda anomali intra-hari proyek; tahap bayangan partial pooling SI-71 tetap terbuka, dinilai satu paket dengan SI-56; angka [C15] kini boleh disitir dengan DOI 10.1109/EMBC58623.2025.11253432
BATAS TANGGAPAN: pencatatan D165-G ronde ini

MSG-GBG-20261204-023
DARI: ai-chat-guardrails (agen pagar keamanan chat) + frontend-qa-uiux (agen penjamin mutu tampilan)
KE: orchestrator, user (lewat laporan agen induk)
JENIS: LEARNING_SHARE + RECOMMENDATION (status usulan)
TOPIK: SI-70 selesai — rubrik mutu narasi chat per jenis jawaban + daftar uji regresi 16 pertanyaan + perkakas penilai dibangun dan dijalankan atas 23 contoh tersimpan (skor jenis: pagi 71,7; deviasi 67,5; mengapa 66,2; lintas-minggu 76,7); celah cakupan pemeriksa untuk narasi pola keluarga P terukur & tertulis
PRIORITAS: normal
BUKTI: docs/research/UJI_SI70_RUBRIK_CHAT_2026-12-04.md; docs/learning/RUBRIK_CHAT_BAYANGAN.json; docs/learning/DAFTAR_UJI_REGRESI_CHAT.json; modul rubrik_chat_qa.py (cek_angka.py v3 dipakai apa adanya, tidak diubah)
TINDAK LANJUT: daftar uji regresi menjadi penawar penuaan contoh (kebenaran dirujuk ke fungsi kode); celah indeks pemeriksa keluarga P menjadi bahan siklus wawasan berikutnya
BATAS TANGGAPAN: pencatatan D165-G ronde ini

# Tahap LANGSUNG Riset Kompetitor/AI Perdana — SI-66 s.d. SI-71

- **Tanggal:** 2026-12-04. **Perintah:** user, 2026-12-04 11:38 WIB ("dan jalankan usulan terdaftar SI-66 s.d. SI-71" + laporan penuh disertai konteks dan penjelasan).
- **Penanggung jawab:** SI-66 — Computation (agen perhitungan) + AI Engineer & Insight (agen penemu pola & wawasan); SI-67 & SI-68 — Computation + Verification Gate (agen gerbang verifikasi); SI-69 & SI-71 — System R&D (agen riset & pengembangan sistem) + Verification Gate; SI-70 — AI Chat Guardrails (agen pagar keamanan chat) + Frontend QA (agen penjamin mutu tampilan). Pelaksana teknis: pekerja di bawah piagam agen pemilik masing-masing. Koordinator akhir: Muse agen induk.
- **Pesan ronde:** MSG-GBG-20261204-020 (SI-66), -021 (SI-67+SI-68), -022 (SI-69+SI-71), -023 (SI-70). **Keputusan pencatatan:** D165-G (keputusan proyek nomor 165). **Entri jurnal perubahan:** Entri 100-G.
- **Sifat ronde:** semua tahap yang dijalankan adalah bayangan/pengukuran/verifikasi/perkakas internal — TIDAK ada yang masuk gerbang resmi, tidak ada yang terbit/tampil, prosedur kalibrasi resmi tidak berubah, snapshot tidak diterbitkan ulang, produksi tidak disentuh. Tahap pakai/terbit tiap usulan tetap keputusan user. Ronde berjalan paralel dengan program tahap LANGSUNG logger (D164-G) — penomoran dibaca ulang tepat sebelum menulis; tidak ada tabrakan.

## 1. Konteks: apa yang dijalankan dan mengapa

Riset perdana perkembangan AI & kompetitor (D160-G) mendaftarkan enam usulan SI-66 s.d. SI-71. User memerintahkan tahap-tahap LANGSUNG-nya dijalankan. Yang termasuk tahap LANGSUNG menurut pendaftaran masing-masing: uji bayangan SI-66 (TabPFN), pengukuran SI-67 (set kalibrasi konformal beragam), uji bayangan SI-68 (konformal tahan-geser), tahap verifikasi + bayangan bersyarat SI-69 (TimeRCD), perkakas QA SI-70 (rubrik naratif chat — LANGSUNG penuh), dan tahap verifikasi primer SI-71 (partial pooling antar-jenis-hari). Disiplin yang sama berlaku di semua jalur: kriteria keberhasilan ditulis di kode/dokumen SEBELUM hasil dilihat, angka dihitung kode, dan vonis kalah/gugur adalah hasil yang sah (preseden SI-47: MOMENT-small gugur 0,4968 < 0,50 tanpa pembulatan).

Catatan kesetiaan rancangan (dinyatakan terbuka): rumusan singkat perintah menyebut SI-66 sebagai "peramalan" dengan target skor tidur & kesiapan — pendaftaran resmi SI-66 di registri MELARANG peramalan hari esok dan menetapkan tugas deskriptif/klasifikasi keadaan hari-yang-sama dengan pembanding EBM + pembanding sederhana. Yang dijalankan adalah rancangan TERDAFTAR (kriteria yang sudah dinyatakan riset), dan kedua target yang disebut perintah tetap tercakup di dalamnya: zona Kesiapan sebagai tugas klasifikasi kesepakatan (CLS-1) dan pita skor tidur sebagai tugas klasifikasi dari fitur non-tidur (CLS-2). Untuk SI-71, pendaftaran resmi menetapkan tahap pertama = verifikasi primer makalah EMBC 2025 [C15]; perintah menambahkan verifikasi tiga klaim — keduanya dijalankan dan dilaporkan terpisah di dokumen verifikasi.

## 2. SI-66 — TabPFN v2 (model fondasi tabel): GUGUR pada tahap bayangan

**Gerbang lisensi (lulus):** kode `tabpfn` Apache 2.0; bobot v2 di bawah Prior Labs License v1.1 (Apache 2.0 + kewajiban atribusi HANYA saat distribusi; pengujian internal dinyatakan bukan distribusi) — terverifikasi dari berkas LICENSE GitHub + LICENSE.txt Hugging Face untuk bobot klasifikasi & regresi. Bobot versi 2.5/3/3.5 berlisensi non-komersial terpisah → TIDAK dipakai; yang dipasang `tabpfn==2.2.1` di venv terisolasi `~/workspace/tools/tabpfn-venv`, data tidak keluar mesin.

**Rancangan:** 4 tugas deskriptif hari-yang-sama, validasi tinggalkan-satu-keluar (LOO — setiap hari ditebak dari semua hari lain) pada lipatan identik untuk semua model. Pembanding: EBM (model kaca proyek, jembatan venv yang ada), ridge/logistik, median global/kelas mayoritas. Kriteria pra-registrasi: TabPFN menang per tugas bila galat mutlak rata-rata (MAE) ≤ pembanding terbaik (regresi) atau akurasi ≥ pembanding terbaik (klasifikasi); LAYAK keseluruhan hanya bila menang ≥3 dari 4 tugas DAN runtime suite ≤1.200 detik.

**Hasil (n efektif per tugas sesudah baris tak lengkap dibuang):**

| Tugas | TabPFN | Pembanding terbaik | Menang? |
|---|---|---|---|
| REG-1 tidur → Body Battery tertinggi (n=63) | MAE 12,34 | EBM 9,31 (ridge 12,78; median 17,26) | Tidak |
| REG-2 beban → HRV malam baris sama (n=63) | MAE 9,68 | EBM 7,78 (ridge 9,60; median 11,47) | Tidak |
| CLS-1 zona Kesiapan dari fitur mentah (n=49) | akurasi 0,9592 | EBM 0,9184 (logistik 0,8980; mayoritas 0,6531) | **Ya** |
| CLS-2 pita skor tidur dari fitur non-tidur (n=63) | akurasi 0,8095 | EBM 0,8254 (mayoritas 0,8095; logistik 0,7778) | Tidak |

**Vonis: GUGUR** — menang 1/4 (syarat ≥3) DAN runtime 1.463,8 detik (±24,4 menit; proses TabPFN 1.315,8 + proses EBM 148,0) melewati batas 1.200 detik; kedua kaki kriteria gagal sendiri-sendiri. Catatan kejujuran yang menyertai angka: kemenangan satu-satunya (CLS-1) adalah tugas yang labelnya fungsi deterministik dari sebagian fiturnya (kebocoran fungsional dinyatakan di muka — uji kesepakatan meniru fungsi terhitung, bukan penemuan); pada CLS-2 akurasi TabPFN persis sama dengan strategi tidak-belajar "selalu tebak kelas mayoritas". Yang terkonfirmasi kuat justru EBM: pembanding terbaik pada 3 dari 4 tugas dengan runtime ±9× lebih cepat — posisi SI-46 tidak bergeser. Kelas timpang dinyatakan penuh (CLS-1 hanya 2 hari Hijau; CLS-2 hanya 1 hari "tinggi"). Catatan eksekusi: penulisan berkas oleh proses latar sandbox tidak bertahan ke cakram pada lingkungan agen ronde ini (artefak lingkungan, teramati berulang); substrat ditulis pelaksana dari keluaran cetak modul dengan skema sama persis, dan angka metrik direproduksi identik pada tiga eksekusi (biji acak tetap) — modul dapat dijalankan ulang kapan pun. Dokumen: UJI_SI66_TABPFN_2026-12-04.md; substrat TABPFN_BAYANGAN.json; modul tabpfn_bayangan.py.

## 3. SI-67 — Set kalibrasi beragam: TIDAK TERBUKTI LEBIH BAIK

**Rancangan:** skor ketidakwajaran radar proyek (fungsi yang sama dengan substrat SI-44 — garis merah SI-68 terpenuhi: hanya baseline deskriptif deterministik proyek), evaluasi asal-bergulir atas 44 hari (22 Okt–4 Des), set kalibrasi tetap 20 hari dari hari-hari sebelumnya, target cakupan nominal 90%. Kriteria pra-registrasi: cara beragam dinyatakan lebih baik hanya bila jarak cakupannya ke 90% lebih kecil dari kronologis dengan selisih ≥2,0 poin.

**Hasil:** kronologis (20 hari terakhir) cakupan **90,91%** (40/44; kuantil rata-rata 2,81); beragam (rakus jenis hari + sebaran skor terjauh) **97,73%** (43/44; kuantil 4,07 — batas jauh lebih lebar); acak (500 undian/hari) **94,59%**. Per jenis hari: kronologis terlemah di hari istirahat (84,62%); beragam menutup semua jenis ≥96,15% tetapi dengan melonggarkan batas. **Vonis: TIDAK TERBUKTI LEBIH BAIK** (jarak 0,91 vs 7,73 poin; selisih −6,82) — pada data proyek, memilih hari paling beragam membeli cakupan berlebih, bukan ketepatan ke target. Jenis "malam tidak lengkap" tidak teruji (hanya 1 hari berskor, 0 hari evaluasi) — dinyatakan apa adanya. Dokumen: UJI_SI67_SI68_KONFORMAL_2026-12-04.md; substrat KONFORMAL_KERAGAMAN_BAYANGAN.json.

## 4. SI-68 — Konformal tahan-geser: tidak ada varian memegang target pada jendela bergeser

**Rancangan:** 50 hari evaluasi bergulir (16 Okt–4 Des); tiga varian — (i) dasar (semua hari sebelumnya tanpa bobot), (ii) bobot kemiripan (kesamaan jenis hari + peluruhan kebaruan 0,97^hari, kuantil terbobot), (iii) jendela pendek (14 hari terakhir). Jendela pergeseran dinyatakan sebelum jalan: blok bulan + lintas-rezim (Desember dinilai dengan kalibrasi beku Okt+Nov).

**Hasil:** keseluruhan — dasar 96,00% (48/50), bobot kemiripan 96,00% (48/50; tidak mengubah satu pun keputusan tertutup dibanding dasar), jendela pendek 94,00% (47/50; terdekat ke target). Per blok: Oktober 100% (semua varian); November dasar/bobot 96,67%, pendek 93,33%; Desember 75% (3/4) semua varian; lintas-rezim 75% (3/4) semua varian. Satu-satunya hari tak tertutup di semua varian/jendela: 2026-12-02. **Bacaan jujur (tanpa janji jaminan):** lapis konformal proyek konservatif di awal dan longgar-luput di Desember (n=4 — satu hari = 25 poin, kasar); pembobotan kemiripan tidak memberi perbaikan terukur pada data ini; jendela pendek adalah varian terdekat ke target dan menjadi bahan penilaian tahap pakai SI-44 kelak. Catatan data: skor 2026-12-02 terbaca 4,38 kini vs 5,26 pada substrat SI-44 beku karena baseline turunan disegarkan sinkron sesudahnya — fungsi skor sama, perbandingan internal konsisten. Dokumen & substrat: sama dengan Bagian 3 (KONFORMAL_GESER_BAYANGAN.json); modul konformal_geser_bayangan.py.

## 5. SI-69 — TimeRCD: verifikasi bersih penuh, uji bayangan GUGUR

**Verifikasi (semua terverifikasi dari sumber primer):** kode publik (GitHub `thu-sail-lab/Time-RCD`, 43 commit, tertaut dari abstrak makalah); bobot publik tanpa gerbang di Hugging Face dan **terbukti oleh unduhan nyata ronde ini** (148.240.612 byte, SHA-256 berawalan `0ee52a69b6f242d8`); lisensi kode & bobot sama-sama Apache-2.0 (teks bobot dibaca dari salinan unduhan lokal karena halaman HF menolak 429); layak CPU (Transformer 8 lapis lebar 512, jendela 5.000 titik, 37.056.387 parameter terhitung saat muat). Catatan versi: satu versi arXiv sempat ditarik (v4) lalu terbit ulang (v5–v6); repo menyatakan diterima di ICML 2026.

**Uji bayangan (kriteria sebelum jalan):** K1 total waktu ≤900 detik; K2 kesepakatan peringkat Spearman skor hari TimeRCD vs matrix profile (metode proyek SI-45) ≥0,50; K3 deskriptif hari acuan 2026-10-13. **Hasil: GUGUR** — K1 lolos telak (muat 4,8 + inferensi 13,8 = 18,8 detik; ingatan puncak 580 MB; 64 hari/33.766 titik), tetapi K2 gagal: Spearman **−0,13** (p=0,32); K3: 13 Okt peringkat 38/64, jendela teratasnya 20:06–20:34 tidak menyentuh acuan matrix profile 08:58–09:26 (skor 4,07). Penjelas terukur: skor TimeRCD jenuh (10/64 hari ≥0,99; nilai tengah 0,86) dan jendela teratasnya mengelompok pukul 05–07 & 17–19 — terbaca mendeteksi peralihan keadaan (bangun tidur; jam dilepas malam sesuai pola pakai user yang tercatat), bukan kelangkaan bentuk segmen. **Rekomendasi pemilik: TimeRCD tidak diadopsi; matrix profile tetap penanda intra-hari proyek.** Lingkungan terisolasi `~/workspace/tools/timercd-venv` dapat dihapus bila vonis diterima (bobot dapat diunduh ulang dari sumber resmi). Dokumen: VERIFIKASI_SI69_SI71_2026-12-04.md; substrat TIMERCD_BAYANGAN.json; modul uji di docs/research/UJI_SI69_TIMERCD_BAYANGAN.py.

## 6. SI-71 — Tahap verifikasi primer: SELESAI (tiga klaim + makalah [C15])

**(a) Makalah EMBC 2025 [C15] — TERVERIFIKASI PENUH:** Edgley, Horne, Saunders, Tsanas, "Personalized Estimation of Fatigue in Endometriosis Using Wrist-Worn Actigraphy Data and Hierarchical Bayesian Modeling", EMBC 2025, DOI 10.1109/EMBC58623.2025.11253432. Keberadaan/venue/penulis terverifikasi (OpenAlex W4416963386 + PubMed PMID 41336543 + PDF versi penerbit ©2025 IEEE); angka terverifikasi kata per kata dari abstrak versi penerbit: 56 pasien, 74,0±27,0 hari/orang, 46 lolos validasi, galat mutlak rata-rata 1,42 vs 2,03, korelasi 0,33. Angka kini boleh disitir dengan DOI-nya. Dua nuansa wajib: halaman IEEE Xplore sendiri tidak terbuka langsung (verifikasi bertumpu PDF penerbit + dua indeks primer yang sepakat persis); dan 1,42 adalah model yang dipersonalisasi (data dasar tiap orang ikut latih) vs regresi umum — BUKAN uji lepas-pasang partial pooling (penggabungan sebagian) murni, dan tugasnya menaksir kelelahan, bukan baseline. Adaptasi proyek (pooling antar-jenis-hari) tetap harus dibuktikan uji bayangan tersendiri, dinilai satu paket dengan SI-56.

**(b) Tiga klaim — semua terverifikasi dari makalah primernya, satu dengan peringatan penulisnya sendiri:**
1. **HEARTS [C7] TERVERIFIKASI** (arXiv:2603.06638; ICML 2026, PMLR 306): 16 dataset, 110 tugas, >20 ribu sampel; model bahasa "jauh di bawah model khusus, dan kinerjanya hanya berkaitan lemah dengan skor penalaran umum" — plus bersandar pada heuristik sederhana & lemah pada penalaran waktu banyak-langkah. (Abstrak menyebut 14 model, teks penuh konferensi 16; angka per-model tetap tidak dikutip.)
2. **AskWearables [C9] TERVERIFIKASI DENGAN PERINGATANNYA** (arXiv:2611.36646): +14 poin (selang kepercayaan 95%: 10–18) pada 100 pertanyaan berkebenaran-diketahui atas kohort sintetis, 9 model, perencana tidak pernah melihat rekaman mentah. Peringatan penulisnya: keunggulan menyusut ke ±7 poin pada hitungan ketat; pada tolok ukur PHIA akurasi subset terjawab sempat lebih rendah (50% vs 56%) dan sesudah perbaikan pra-registrasi menyamai versi kata asli (55%=55%) tetapi tidak pada label PHIA (40% vs 47%); kebocoran 1/300 run berupa angka karangan. Angka +14 poin kini boleh disitir SELALU beserta syarat & peringatannya.
3. **Doherty dkk. 2025 [C16] TERVERIFIKASI kata per kata** dari abstraknya (Translational Exercise Biomedicine 2025;2:128–144, DOI 10.1515/teb-2025-0001): 14 skor gabungan dari 10 produsen — "tidak satu pun produsen mengungkap rumus algoritma persisnya, dan sedikit yang memberi validasi empiris atau bukti peer-review". Batas: halaman De Gruyter menolak 405; bertumpu abstrak resmi via OpenAlex. Catatan tambahan sesuai perintah: klaim komposit "kesehatan mental" terpisah TIDAK ditemukan di katalog mana pun (terdekat hanya skor stres WHOOP/Coros) — tidak ada yang dikarang.

Dokumen: VERIFIKASI_SI69_SI71_2026-12-04.md.

## 7. SI-70 — Rubrik QA naratif chat: SELESAI

**Yang dibangun:** perkakas penilai `rubrik_chat_qa.py` (mengimpor pemeriksa `cek_angka.py` v3 apa adanya — tidak diubah; cap waktu berkasnya tetap 3 Des), rubrik tertulis per jenis jawaban, dan daftar uji regresi 16 pertanyaan lintas-minggu/bulan/"mengapa"/pagi/deviasi yang kebenarannya dirujuk ke sumber hitungan kode (mis. REG-06 pasangan tertunda tidur→detak istirahat dihitung ulang dari basis data: 62 pasang, 51 vs 53 — jawaban hanya lulus bila menyatakan belum terbukti/berlawanan arah; REG-10 kolesterol: satu-satunya jawaban benar "belum tercatat" karena simpanan lab kosong).

**Skor atas 23 contoh tersimpan** (3 kalimat contoh kerja prototipe pemeriksa + 10 narasi pola terbit audit penghubung + 10 narasi acuan audit uji pertanyaan; dokumen audit kecepatan konteks tidak memuat contoh jawaban — dinyatakan apa adanya):

| Jenis | n | Rata-rata | Angka sama kode | Sitasi tanggal | Tanpa diagnosis | Bahasa awam | Klaim tak berlebih |
|---|---|---|---|---|---|---|---|
| Ringkasan pagi | 4 | 71,7 | 33,3 | 100 | 100 | 25,0 | 100 |
| Penjelasan deviasi | 2 | 67,5 | 25,0 | 100 | 100 | 50,0 | 100 |
| Jawaban "mengapa" | 11 | 66,2 | 0,0 | 90,9 | 100 | 40,1 | 100 |
| Lintas-minggu/bulan | 6 | 76,7 | 0,0 | 66,7 | 100 | 83,3 | 100 |

**Temuan terpenting:** (1) perkakas menangkap contoh yang memang sengaja salah — jawaban contoh yang mengutip "kolesterol total 210 mg/dL" padahal simpanan lab kosong diblokir dan kejujuran-data-kosongnya 0, persis kriteria yang dibuat untuk itu; hanya 1 dari 23 contoh menyentuh simpanan kosong (cakupan uji tipis — dinyatakan). (2) Narasi pola resmi keluarga P (penghubung kejadian) bernilai 0 pada kriteria angka di kesepuluh contoh karena tiga sebab tercampur: angka agregatnya di luar indeks pemeriksa (pemeriksa hanya mengindeks pola keluarga W — batas jujurnya sendiri sejak SI-24), sebagian narasi basi (ditulis 1 Des dengan 60 pasangan; blok terbit kini 63 pasangan, kekuatan −0,43 → −0,45), dan angka ambang ikut tertangkap sebagai klaim. Celah cakupan pemeriksa untuk kelas jawaban pola keluarga P kini tertulis terukur, bukan kesan. (3) Bahasa awam titik lemah lintas jenis — bahkan contoh yang angkanya cocok persis kehilangan nilai karena "HRV" tampil tanpa penjelasan pendamping; narasi pola memakai "median"/"Spearman" tanpa padanan awam. (4) Ada contoh lulus penuh (100): narasi rekor tidur 7,95 jam pada 26 Nov 2026 dan narasi lari dengan peringatan total gabungan dua jenis lari. Heuristik rubrik adalah penanda, bukan pembuktian (bisa keliru dua arah; pemeriksaan frasa penyangkal berjalan lebih dulu agar penyangkalan tidak dihukum). Dokumen: UJI_SI70_RUBRIK_CHAT_2026-12-04.md; substrat RUBRIK_CHAT_BAYANGAN.json; daftar DAFTAR_UJI_REGRESI_CHAT.json.

## 8. Status usulan sesudah ronde ini

- **SI-66:** tahap bayangan SELESAI — vonis GUGUR; diusulkan DITOLAK/ditutup pada tahap bayangan (pencatatan penutupan mengikuti keputusan ini; tahap pakai tidak diajukan).
- **SI-67:** tahap ukur SELESAI — vonis TIDAK TERBUKTI LEBIH BAIK; pemakaian hasil tetap wilayah tahap pakai SI-44 (PERLU KEPUTUSAN, terdaftar terpisah).
- **SI-68:** tahap bayangan SELESAI; pemakaian resmi tetap wilayah SI-44.
- **SI-69:** SELESAI — DITOLAK pada tahap bayangan (verifikasi bersih, kesepakatan gugur).
- **SI-70:** SELESAI (perkakas internal; pemakaian berlanjut sebagai QA internal siklus berikutnya).
- **SI-71:** tahap verifikasi SELESAI; tahap bayangan partial pooling antar-jenis-hari tetap TERBUKA, dinilai satu paket dengan SI-56; mengganti baseline resmi tetap PERLU KEPUTUSAN.

## 9. Yang tidak berubah

Gerbang resmi & aturan terbit, kontrak/skema, ambang, kalibrasi beku, anggaran konteks chat 8.000 token, config.json, schemaVersion 7, snapshot (tidak diterbitkan ulang), history.db (hanya dibaca), anchor A1–A10, produksi. Modul pipeline lama tidak diubah (cek_angka.py utuh terverifikasi cap waktunya); yang baru hanya modul bayangan/perkakas: tabpfn_bayangan.py, konformal_geser_bayangan.py, rubrik_chat_qa.py (terdaftar di manifes kode lewat jalur resmi) + modul uji SI-69 di docs/research/. Dua venv terisolasi baru di ~/workspace/tools/: tabpfn-venv & timercd-venv.
