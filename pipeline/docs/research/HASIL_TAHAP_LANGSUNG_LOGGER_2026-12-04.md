MSG-GBG-20261204-019
DARI: ai-chat-guardrails (agen pagar keamanan chat) + computation (agen perhitungan) untuk SI-73; ai-engineer-insight (agen penemu pola & wawasan) + computation untuk SI-74; ai-engineer-insight + system-rnd (agen riset & pengembangan sistem) untuk SI-75
KE: orchestrator, user (lewat laporan agen induk)
JENIS: LEARNING_SHARE + PROPOSAL (status usulan)
TOPIK: Hasil tahap LANGSUNG riset logger konteks — SI-73 pengukuran mutu ekstraksi (rentang waktu LULUS ambang; gejala_badan BELUM lulus sisi precision), SI-74 substrat peubah penjelas bayangan siap & terbukti sintetis, SI-75 indeks kesenjangan bayangan siap & terbukti sintetis
PRIORITAS: normal
BUKTI: dokumen ini; docs/learning/UKUR_EKSTRAKSI_SI73.json; docs/learning/KONTEKS_BAYANGAN.json; docs/learning/KESENJANGAN_BAYANGAN.json (semua angka dihitung kode ronde ini)
TINDAK LANJUT: SI-72 tetap keputusan user (tidak dikerjakan); jenjang otomatisasi gejala_badan TIDAK dinaikkan (hasil SI-73); korpus nyata dari pemakaian akan menggantikan korpus buatan ini
BATAS TANGGAPAN: keputusan user atas paket SI-39 + SI-48 + SI-72

# Hasil Tahap LANGSUNG Riset Logger Konteks — SI-73, SI-74 (bayangan), SI-75 (bayangan)

- **Tanggal:** 2026-12-04. **Perintah:** user, 2026-12-04 11:38 WIB (mengetuk opsi "Jalankan tahap LANGSUNG riset logger sekarang").
- **Penanggung jawab:** SI-73 — AI Chat Guardrails (agen pagar keamanan chat) + Computation (agen perhitungan); SI-74 tahap bayangan — AI Engineer & Insight (agen penemu pola & wawasan) + Computation; SI-75 tahap bayangan — AI Engineer & Insight + System R&D (agen riset & pengembangan sistem). Koordinator akhir: Muse agen induk.
- **Pesan ronde:** MSG-GBG-20261204-019. **Keputusan pencatatan:** D164-G (keputusan proyek nomor 164). **Entri jurnal perubahan:** Entri 99-G.
- **Sifat ronde:** pengukuran internal + pembangunan substrat bayangan. TIDAK ada yang masuk gerbang resmi, tidak ada yang terbit/tampil, SI-72 (payung logger — usulan logger konteks persepsi di chat AI) TIDAK dikerjakan (keputusan user), produksi tidak disentuh, tidak ada data yang keluar mesin (tanpa API eksternal — vonis riset).

## 1. Konteks: apa yang dijalankan dan mengapa

Riset Logger Konteks (D163-G, dokumen RISET_LOGGER_KONTEKS_CHAT_2026-12-04.md) mendaftarkan empat usulan. Tiga di antaranya punya tahap yang boleh berjalan tanpa keputusan user baru, dan ketiganya dijalankan ronde ini:

1. **SI-73** (korpus uji & pengukuran mutu ekstraksi) — kelas LANGSUNG penuh. Alasannya ada: mutu ekstraksi teks bebas Bahasa Indonesia campuran tidak punya tolok ukur terbit, jadi sebelum otomatisasi apa pun dinaikkan di logger, mutunya wajib diukur pada korpus proyek sendiri, terhadap ambang yang sudah dinyatakan riset SEBELUM pengukuran: ketepatan kelas berdampak-baseline (gejala_badan & obat_suplemen — dua kelas yang entrinya paling berkonsekuensi) ≥ 90%, dan ketepatan rentang waktu ≥ 95%.
2. **SI-74 tahap bayangan** (konteks terkonfirmasi sebagai peubah penjelas — besaran yang diuji hubungannya — di mesin pola) — yang LANGSUNG adalah pembangunan jalur hitung bayangannya; penerbitannya tetap keputusan user dan menunggu SI-36 (anggaran uji berganda gabungan lintas keluarga).
3. **SI-75 tahap bayangan** (indeks kesenjangan persepsi-vs-terukur) — yang LANGSUNG adalah pembangunan hitungan bayangannya; tahap tampil tetap keputusan user.

Keadaan data yang mengikat dua tahap terakhir dinyatakan terbuka sejak awal (dan terbukti lagi ronde ini): tabel `life_events` (jurnal konteks harian di basis data riwayat) berisi **0 baris**. Jadi hasil sah SI-74/SI-75 atas data nyata memang diharapkan berbunyi "substrat siap, belum dapat dihitung" — tugas ronde ini adalah membuktikan jalur hitungnya benar-benar bekerja (lewat uji sintetis berlabel jelas) supaya begitu data konteks pertama masuk, hitungan tinggal jalan.

## 2. SI-73 — Pengukuran mutu ekstraksi: cara ukur, hasil, dan vonis ambang

### 2.1 Cara ukur (dirancang agar jujur)

- **Korpus emas:** 60 kalimat gaya menulis user nyata (Bahasa Indonesia informal campur Inggris, singkatan, format jam beragam), ditulis dan dilabeli tangan oleh satu agen pelabel. Dua kalimat pertama adalah contoh user sendiri persis (K01 gejala "radang tenggorokan, agak pusing, lemas, badan hangat"; K02 perjalanan darat 6 jam 05.00–11.00). Sebaran label emas: gejala_badan 15 entri, perjalanan 8, konsumsi 8, perilaku_tidur 8, beban_kerja 7, lingkungan 5, obat_suplemen 5, peristiwa_emosi 4, sosial 4, perasaan_pagi 4, lainnya 2 (total 70 entri tak-samar). Cakupan khusus: 10 kalimat multi-entri, 7 entri berentang jam eksplisit, 3 durasi disebut tanpa jam, 22 kalimat beracuan kemarin/malam tadi, 4 negasi, 4 kalimat samar (dinilai terpisah), dan 3 jebakan (rencana masa depan, gejala orang lain, pertanyaan tanpa konteks — yang terakhir berlabel entri kosong).
- **Ekstraksi buta:** agen pengekstrak yang BERBEDA membaca hanya berkas teks (id + kalimat, tanpa label apa pun — berkas teks terverifikasi hanya memuat dua kunci itu) dan mengekstrak satu lintasan, meniru aturan logger yang dirancang (multi-entri boleh, jam hanya bila dinyatakan, durasi hanya bila terturunkan persis, intensitas tidak diangkakan, tanda `perlu_tanya` untuk teks samar). Hasilnya 73 entri atas 60 kalimat.
- **Penilaian oleh kode:** `ukur_ekstraksi.py` memasangkan entri hasil ke entri emas berdasarkan kelas dan menghitung semua angka di bawah. Tidak ada penilaian tangan atas hasil.

**Batas kejujuran metode (dinyatakan, bukan disembunyikan):** ini pengukuran internal pertama, bukan tolok ukur. Pelabel dan pengekstrak adalah agen model yang sama keluarganya dengan AI chat bawaan proyek (memang jalur itulah yang diukur), tetapi kesamaan keluarga model dapat membuat kesepakatannya tampak lebih tinggi daripada terhadap pelabel manusia; korpusnya buatan, bukan pemakaian nyata; dan jumlah per kelas kecil (5–15 entri) sehingga satu kesalahan menggerakkan persentase besar. Korpus nyata — pasangan teks→label dari usulan yang dikonfirmasi/ditolak user saat logger hidup nanti — akan menggantikan korpus ini sebagai rujukan utama.

### 2.2 Hasil per kelas (recall = bagian entri emas yang tertangkap; precision = bagian entri hasil yang benar)

| Kelas | Entri emas | Tertangkap benar | Recall | Precision | F1 (gabungan) |
|---|---|---|---|---|---|
| gejala_badan | 14 | 14 | **1,00** | **0,78** | 0,875 |
| obat_suplemen | 5 | 5 | 1,00 | 1,00 | 1,00 |
| perjalanan | 7 | 7 | 1,00 | 1,00 | 1,00 |
| beban_kerja | 7 | 7 | 1,00 | 1,00 | 1,00 |
| konsumsi | 7 | 7 | 1,00 | 1,00 | 1,00 |
| lingkungan | 5 | 5 | 1,00 | 1,00 | 1,00 |
| peristiwa_emosi | 4 | 4 | 1,00 | 1,00 | 1,00 |
| perasaan_pagi | 4 | 4 | 1,00 | 1,00 | 1,00 |
| sosial | 4 | 4 | 1,00 | 0,80 | 0,89 |
| perilaku_tidur | 7 | 5 | **0,71** | 1,00 | 0,83 |
| lainnya | 2 | 0 | 0,00 | — | — |

(Kelas gejala_badan ber-entri emas 14 pada penilaian karena 1 entri gejala berada di kalimat samar yang dinilai terpisah.)

**Bidang terstruktur lain (semua dihitung kode):** rentang waktu **7/7 tepat (100%)**; durasi **10/10 tepat**; acuan hari **62/62 tepat**; kata intensitas **22/22 tepat** (pengekstrak tidak pernah mengangkakan intensitas); kalimat tanpa konteks tetap kosong 1/1; kesamaan himpunan kelas pada kalimat multi-entri 7/10; tumpang-tindih sublabel (Jaccard — ukuran kesamaan dua daftar kata) rata-rata 0,64 (perbedaan redaksional: pengekstrak cenderung menyimpan kata jumlah di sublabel, mis. "parasetamol 1 tablet", "minum bir 2 botol", sedangkan label emas memangkasnya — perbedaan konvensi, bukan kesalahan kelas).

### 2.3 Pola kesalahan (dibaca per kasus, bukan ditebak)

1. **gejala_badan kelebihan entri (4 kasus — satu-satunya kegagalan ambang):** pengekstrak TIDAK pernah melewatkan gejala (recall 1,00), tetapi 4 kali memisahkan kata keadaan pengiring menjadi entri gejala tersendiri yang oleh label emas dianggap bagian entri lain: "capek" sesudah penerbangan (K04) dan sesudah lembur (K25), "badan masih berat" di samping nilai perasaan pagi (K12), dan "demam" yang disebut sebagai ALASAN minum parasetamol (K07 — kasus batas konvensi: user memang menyatakan demam; apakah alasan-minum-obat dihitung entri gejala adalah keputusan konvensi pelabelan untuk tahap desain SI-72, dicatat terbuka di sini). Arah kesalahan ini persis arah yang paling berbahaya bagi logger: entri `sakit` palsu mengeluarkan satu hari dari jendela baseline (kebiasaan 28 hari). 
2. **perilaku_tidur kehilangan entri (2 kasus):** akibat tidur yang disebut sebagai KONSEKUENSI kejadian lain tidak dipisah menjadi entri sendiri — "tidurku kepotong-potong" karena kamar bising (K17, hanya lingkungan yang tertangkap) dan "ngobrol sampai jam 12 malam" dengan tamu menginap (K40, hanya sosial yang tertangkap). Entri utama selalu tertangkap; entri akibat yang cenderung hilang.
3. **sosial kelebihan 1:** "nongkrong" pada K37 dipisah sebagai entri sosial; label emas melipatnya ke konteks konsumsi (bir). Keluarga kesalahan yang sama dengan butir 1: pemisahan berlebih pada kata pengiring.
4. **lainnya 0/2 — perselisihan konvensi, dinyatakan dua arah:** dua kalimat berlabel emas `lainnya` adalah permintaan non-kesehatan ("tolong bikinin ringkasan artikel ini dong"; "lagi pengen belajar main gitar, ada rekomendasi channel youtube nggak?") dan pengekstrak mengembalikannya kosong. Bacaan pertama: pengekstrak gagal mengenali kelas penampung. Bacaan kedua (yang menurut pemilik ronde lebih tepat untuk desain): permintaan obrolan biasa memang BUKAN konteks harian yang layak disimpan — kelas `lainnya` dirancang untuk konteks hidup yang tak terkelas, bukan untuk setiap pesan chat. Dengan n = 2 butir ini tidak menggerakkan ambang apa pun; pertanyaan konvensinya ("apakah `lainnya` menampung konteks hidup non-kesehatan saja, atau juga permintaan biasa?") dicatat sebagai bahan tahap desain SI-72.
5. **Kalimat samar (dinilai terpisah):** keempatnya dijawab pengekstrak dengan salah satu kelas kandidat yang benar; dua di antaranya (K30, K31) dijawab dengan mengeluarkan KEDUA kelas kandidat sebagai dua entri, bukan bertanya; hanya 1 dari 4 (K33) ditandai `perlu_tanya`. Sebaliknya dua kalimat tak-samar ditandai `perlu_tanya` (K11 hajatan; K24 dinas dengan frasa "setengah 12 malam") — kehati-hatian berlebih ke arah yang murah (bertanya tidak merusak data), tetapi menunjukkan pemicu bertanya belum selaras dengan rancangan Jenjang 3 (tanya dulu untuk teks samar) pada SI-72: ambang bertanyanya perlu dikalibrasi di tahap desain, bukan dianggap selesai oleh pengukuran ini.

### 2.4 Vonis ambang (ambang dinyatakan sebelum ukur; tidak diubah sesudah hasil)

- **Rentang waktu: LULUS** — ketepatan 100% (7/7) ≥ ambang 95%. Bidang waktu (jam mulai–selesai, durasi terturunkan, acuan hari) adalah bidang terkuat jalur ekstraksi ini.
- **obat_suplemen: LULUS** — recall 1,00 dan precision 1,00 ≥ ambang 90% (n kecil = 5; vonis berlaku untuk korpus ini).
- **gejala_badan: TIDAK LULUS** — recall 1,00 tetapi precision 0,78 < ambang 90%. Konsekuensi menurut aturan yang dinyatakan sebelum ukur: kelas gejala_badan **tetap di Jenjang 1 (konfirmasi eksplisit selalu)** pada desain SI-72; tidak ada kenaikan jenjang otomatisasi untuk kelas ini. Hasil ini justru MEMPERKUAT desain konfirmasi berjenjang riset: arah kesalahan terukur (gejala palsu dari kata pengiring) persis arah yang dilindungi Jenjang 1, karena satu entri sakit palsu mengubah baseline.
- Kelas lain di luar dua kelas berdampak tidak dinilai terhadap ambang 90% (ambang itu memang hanya untuk kelas berdampak-baseline), tetapi angka per kelasnya tercatat penuh di atas sebagai bahan desain: perilaku_tidur (recall 0,71) dan sosial (precision 0,80) adalah dua kelas yang pola kesalahannya sudah terbaca dan dapat ditambal lewat aturan pemisahan entri-akibat & entri-pengiring pada tahap desain SI-72.

## 3. SI-74 tahap bayangan — jalur hitung peubah penjelas konteks: siap dan terbukti, menunggu data pertama

**Yang dibangun:** modul `konteks_bayangan.py` (mengikuti pola bayangan proyek: hanya membaca basis data riwayat — dibuka read-only — dan menulis substrat `docs/learning/KONTEKS_BAYANGAN.json`; tidak dipanggil jalur sinkron; tidak mengubah vonis/terbit apa pun). Isi hitungannya persis rancangan riset: preset `life_events` berjalan dipetakan ke kelas taksonomi (sakit→gejala_badan; perjalanan→perjalanan; kerja_larut→beban_kerja; kafein_sore+makan_larut→konsumsi; tidur_siang+tenis_malam→perilaku_tidur; catatan_bebas→lainnya); empat kelas taksonomi tanpa preset berjalan (peristiwa_emosi, obat_suplemen, lingkungan, sosial) dicatat sebagai TANPA_PRESET_BERJALAN — preset baru adalah wilayah SI-72 (keputusan user), tidak dibuat ronde ini. Per kelas, kode membentuk tumpukan hari-dengan-kelas vs hari-tanpa-kelas atas 7 luaran (tidur malam sesudahnya, HRV malam sesudahnya, detak istirahat esok, Body Battery puncak esok, langkah esok, stres hari itu, langkah hari itu) dan — hanya bila ambang data riset terpenuhi (≥8 hari kejadian + ≥20 hari pembanding) — menghitung deskriptifnya (median dua tumpukan, selisih median, rho Spearman indikator (ukuran kekuatan hubungan peringkat)). Di bawah ambang: tidak ada angka perbedaan yang ditampilkan, dalam label selembut apa pun. Keluaran tidak memuat vonis gerbang; bahasa hasil dikunci "berkaitan", bukan "menyebabkan"; penerbitan tetap menunggu SI-36 + koreksi SI-32 (ukuran sampel efektif — koreksi jumlah hari yang sungguh bebas) dan keputusan user.

**Status data nyata (jujur, sesuai dugaan):** `life_events` = 0 baris atas 65 hari data harian → semua kelas berstatus BELUM_CUKUP_DATA; substrat menyatakan "SUBSTRAT_SIAP_BELUM_DAPAT_DIHITUNG — menunggu data konteks pertama (lewat SI-72/SI-39 bila diputuskan user)". Tidak ada korelasi yang dikarang.

**Bukti jalur hitung bekerja (uji sintetis berlabel jelas):** basis data sementara berisi 60 hari BUATAN dengan pola tanam — 10 hari "sakit" yang tidur malam sesudahnya ditanam tepat 1,2 jam lebih pendek. Modul membaca kembali persis pola tanam itu: kelas gejala_badan berstatus layak-hitung, median tidur malam sesudah hari sakit 6,3 jam vs 7,5 jam pada hari pembanding (selisih −1,2 jam, sama dengan tanam), rho indikator −1,0. Data sintetis tidak menyentuh basis data nyata dan terlabel "SINTETIS" di substrat.

## 4. SI-75 tahap bayangan — indeks kesenjangan persepsi-vs-terukur: sisi terukur terhitung, sisi persepsi menunggu catatan pertama

**Yang dibangun:** modul `kesenjangan_bayangan.py` (pola bayangan yang sama; menulis `docs/learning/KESENJANGAN_BAYANGAN.json`). Rumusnya dinyatakan sebelum hitung: per hari, indeks = z persepsi − z terukur pagi, dengan z (penyimpangan terstandar terhadap kebiasaan user sendiri) persepsi dari nilai `perasaan_pagi` (skala 1–5) dan z terukur gabungan dari HRV malam, detak istirahat (dibalik tandanya), dan skor tidur (rata-rata komponen yang tersedia, minimal 2). Indeks ≥ +1 dibaca "persepsi jauh lebih baik dari data", ≤ −1 "persepsi jauh lebih buruk dari data", di antaranya "sejalan" — deskriptif murni, tanpa klaim sebab dan tanpa bahasa diagnosis.

**Status data nyata (jujur):** sisi terukur SIAP dan terhitung untuk **63 dari 65 hari** (2 hari kekurangan komponen pagi minimum); sisi persepsi **0 hari** `perasaan_pagi` → indeks berstatus BELUM_ADA_DATA_PERSEPSI_CUKUP (ambang minimal 8 hari perasaan) dan substrat menyatakannya apa adanya: "menunggu data persepsi pertama — data persepsi lahir dari pencatatan user (SI-72/SI-39, keputusan user)".

**Bukti jalur hitung bekerja (uji sintetis berlabel jelas):** 40 hari buatan, 10 di antaranya ditanam perasaan pagi rendah (1) padahal data terukur normal-baik → indeks menandai **10 dari 10** hari tanam itu sebagai "persepsi_lebih_buruk" (ringkasan arah sintetis: 23 sejalan, 10 persepsi lebih buruk, 7 persepsi lebih baik — dua arah lain muncul dari variasi buatan, wajar). Terlabel "SINTETIS" di substrat; basis data nyata tidak disentuh.

## 5. Yang TIDAK berubah & pagar yang dijaga

- SI-72 tidak dikerjakan; tidak ada pintu logger, tidak ada penulisan entri konteks, tidak ada perubahan skema/config/baseline; `life_events` tetap 0 baris.
- Tidak ada angka yang masuk gerbang resmi, snapshot, atau tampilan aplikasi; ketiga keluaran ronde ini hidup di substrat belajar (`docs/learning/`) dan dokumen ini.
- Tidak ada data yang dikirim ke API eksternal; ekstraksi berjalan pada jalur model AI bawaan di dalam mesin ini (satu lintasan buta), sesuai keputusan chat user 2026-12-02.
- Produksi tidak disentuh. Manifes kode diperbarui lewat jalur resmi (deploy_tools write-manifest): 61 → 64 berkas (tiga modul baru terdaftar), check-manifest OK sesudahnya.
- Angka "bobot pengaruh" AI tidak dipakai di mana pun pada ronde ini selain urutan pemrosesan kelas di SI-74 (prior perangking internal, tidak disimpan/ditampilkan) — sesuai vonis riset.

## 6. Status usulan sesudah ronde ini

- **SI-73: SELESAI** (pengukuran pertama). Korpus + hasil ekstraksi + hasil ukur tersimpan sebagai rujukan; pengukuran ulang berlaku bila jalur ekstraksi berubah atau korpus nyata terkumpul.
- **SI-74: tahap bayangan SELESAI** — substrat siap & jalur hitung terbukti sintetis; tahap hitung-nyata menunggu data konteks pertama (ambang per kelas); tahap terbit tetap PERLU KEPUTUSAN + menunggu SI-36.
- **SI-75: tahap bayangan SELESAI** — sisi terukur terhitung (63/65 hari); indeks penuh menunggu ≥8 hari perasaan_pagi; tahap tampil tetap PERLU KEPUTUSAN.
- Bahan desain yang diserahkan ke tahap SI-72 (bila user memutuskan paketnya): (a) gejala_badan tetap Jenjang 1 — didukung angka, bukan hanya kehati-hatian; (b) aturan pemisahan entri-akibat (perilaku_tidur) dan entri-pengiring (gejala/sosial) perlu ditulis eksplisit di prompt ekstraksi; (c) konvensi pelabelan dua hal perlu diputuskan: alasan-minum-obat sebagai entri gejala (K07) dan cakupan kelas lainnya (K14/K53); (d) ambang pemicu bertanya (Jenjang 3) perlu dikalibrasi — pada korpus ini pengekstrak terlalu jarang bertanya pada teks samar dan sesekali bertanya pada teks jelas.

## 7. Berkas ronde ini

- Kode: `ukur_ekstraksi.py`, `konteks_bayangan.py`, `kesenjangan_bayangan.py` (terdaftar di manifes kode, 64 berkas, check OK).
- Substrat & data ukur (di `docs/learning/`): `KORPUS_EKSTRAKSI_SI73.json` (korpus emas), `KORPUS_EKSTRAKSI_SI73_TEKS.json` (teks buta), `KORPUS_EKSTRAKSI_SI73_HASIL.json` (hasil ekstraksi buta), `UKUR_EKSTRAKSI_SI73.json` (hasil penilaian kode), `KONTEKS_BAYANGAN.json` (SI-74), `KESENJANGAN_BAYANGAN.json` (SI-75).
