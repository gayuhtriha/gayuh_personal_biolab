# Laporan Wawasan Pertama — Gayuh BioLab Graph (salinan)

*Laporan analisis pertama agen AI Engineer & Insight. Satu lintasan analisis
hanya-baca atas basis data riwayat salinan (62 hari, 1 Oktober – 1 Desember
2026; 31 aktivitas tercatat di basis data) untuk mencari pola BARU — di luar
17 hubungan yang sudah diuji Gelombang 5 (10 terbit, 7 ditahan saat itu).
Semua angka dalam laporan ini dihitung oleh kode
(`wawasan_pertama_analisis.py`, hasil mentahnya di
`wawasan_pertama_hasil.json`), bukan perkiraan. Ini pola yang berulang di
datamu sendiri — bukan sebab-akibat dan bukan nasihat medis.*

---

## Ringkasan untuk Pembaca

Tiga hal paling menonjol dari lintasan ini:

1. **Napas saat tidur adalah sinyal malammu yang paling rapi.** Pada malam
   ketika napas tidurmu lebih cepat, variasi detak jantung (HRV) malam itu
   jauh lebih rendah dan detak jantung istirahat paginya lebih tinggi.
   Kekuatannya −0,80 dan +0,67 (skala −1 sampai 1) — termasuk yang terkuat
   yang pernah ditemukan di datamu, menyaingi pola olahraga berat → HRV
   dari Gelombang 5 (−0,72).
2. **Ada satu malam dalam sepekan yang selalu pendek: malam sesudah tenis
   hari Selasa.** Tenis adalah ritual Selasa malammu — 8 dari 8 Selasa ada
   sesi tenis malam — dan tidur pada malam-malam itu tidak pernah mencapai
   5 jam (nilai tengah hanya sekitar 3,0 jam, melawan 4,7 jam pada malam
   lain).
3. **November terlihat lebih pulih daripada Oktober** pada beberapa sinyal
   sekaligus (skor tidur, titik terendah Body Battery, detak istirahat
   yang perlahan menurun), walaupun langkah harian justru menurun. Arahnya
   membaik, besarnya kecil — dibaca sebagai kecenderungan, bukan vonis.

Dari 28 hipotesis baru yang diuji dengan ambang bukti proyek yang sama
seperti Gelombang 5, **12 lolos terbit dan 16 ditahan**. Yang ditahan tetap
ditulis lengkap dengan angkanya di bagian 3 — tidak disembunyikan.

---

## 1. Temuan yang Lolos Ambang (Terbit)

Urutan berdasarkan kekuatan bukti. Kata wajibnya tetap: ini **pola yang
berulang di datamu**, selalu dengan jumlah bukti dan contoh tanggal.

### 1.1 Napas tidur lebih cepat sejalan dengan HRV malam itu yang jauh lebih rendah

- Angka bukti: kekuatan pola −0,80 dari 60 malam. Malam dengan napas tidur
  di bawah 16 kali per menit: nilai tengah HRV 89. Malam dengan napas 16
  atau lebih: nilai tengah HRV 74 — selisih 15 poin.
- Contoh tanggal: 25 November (napas 17/menit → HRV 44, terendah di seluruh
  data); 4 November (napas 17 → HRV 50); 14 Oktober (napas 16 → HRV 50).
- Padanan pustaka: P15 (panel sinyal malam — durasi tidur, detak istirahat,
  HRV, dan napas bergerak bersama sebagai satu panel); konteks deviasi
  baseline personal P11 dan P23.
- Artinya, hati-hati: napas, HRV, dan detak istirahat diukur alat yang sama
  pada malam yang sama, jadi ini pola *kebersamaan satu malam*, bukan
  bukti napas menyebabkan apa pun. Kegunaan praktisnya: napas tidur layak
  dibaca sebagai anggota trio sinyal malam (napas + HRV + detak istirahat)
  — malam yang berat biasanya terlihat di ketiganya sekaligus, seperti
  2 November (napas tertinggi 19/menit, detak istirahat tertinggi 60,
  tidur hanya 1,9 jam).

### 1.2 Napas tidur lebih cepat sejalan dengan detak istirahat pagi yang lebih tinggi

- Angka bukti: kekuatan pola +0,67 dari 60 malam. Napas di bawah
  16/menit → detak istirahat nilai tengah 50; napas 16 atau lebih → 53
  (selisih 3 denyut per menit).
- Contoh tanggal: 2 November (napas 19 → detak istirahat 60, tertinggi di
  seluruh data); 28 Oktober (napas 18 → 60); 14 Oktober (napas 16 → 58).
- Padanan pustaka: P15 dan P11 (kenaikan detak istirahat terhadap baseline
  pribadi sebagai penanda deviasi).
- Artinya: pasangan temuan 1.1 — sisi kedua dari trio malam yang sama.

### 1.3 Semakin banyak menit bergerak aktif, semakin besar Body Battery terkuras hari itu

- Angka bukti: kekuatan pola +0,57 dari 62 hari. Hari tanpa menit
  intensitas tercatat: pengurasan nilai tengah 45 poin. Hari dengan menit
  intensitas: 67 poin (selisih 22).
- Contoh tanggal: 1 Desember (231 menit intensitas → terkuras 89);
  24 November (155 menit → 87); 27 November (53 menit → 83).
- Padanan pustaka: P12/P13 — Body Battery adalah skor gabungan Garmin
  yang rumusnya tidak dipublikasikan, jadi temuan ini dibaca sebagai
  *konsistensi internal* (angka gerak Garmin sejalan dengan angka
  energinya sendiri), bukan validasi medis.
- Artinya: pengurasan Body Battery di datamu memang mengikuti dosis gerak
  hari itu secara teratur — bukan angka acak. Ini menenangkan untuk
  membaca kartu Body Battery: besarnya terkuras terutama mencerminkan
  seberapa berat harimu, dan sisanya (tidur malam sebelumnya) dibaca dari
  temuan 1.5.

### 1.4 Skor tidur yang lebih baik sejalan dengan stres hari itu yang lebih rendah

- Angka bukti: kekuatan pola −0,46 dari 60 malam/hari. Malam berskor di
  bawah nilai tengah (49,5): stres hari itu nilai tengah 29,5. Malam
  berskor di atasnya: stres 24,5 (selisih 5 poin).
- Contoh tanggal: 26 November (skor 88, tertinggi → stres 18);
  15 November (skor 57 → stres 15); 22 November (skor 54 → stres 15).
- Padanan pustaka: P15 (sinyal malam berasosiasi dengan stres yang
  dirasakan pada data kelompok; di sini yang terukur adalah stres Garmin,
  bukan stres yang dirasakan — beda itu dinyatakan apa adanya, sejalan
  peringatan P13).
- Artinya: ini melengkapi pola lama Gelombang 5 yang memakai *durasi*
  tidur (tidur pendek → stres lebih tinggi, −0,43). Skor tidur — yang
  memuat kualitas, bukan hanya lama — membawa pola yang sama sedikit
  lebih kuat. Durasi dan kualitas berjalan seiring di datamu.

### 1.5 Tidur lebih panjang sejalan dengan titik terendah Body Battery yang lebih tinggi

- Angka bukti: kekuatan pola +0,46 dari 60 malam. Tidur di bawah 4,6 jam:
  titik terendah Body Battery hari itu nilai tengah 5. Tidur 4,6 jam atau
  lebih: nilai tengah 10.
- Contoh tanggal: 7 Oktober (tidur 3,8 jam → Body Battery tertinggi hari
  itu hanya 5 dan titik terendahnya 5); 26 November (tidur 7,95 jam →
  titik terendah 24).
- Catatan kejujuran: ini *varian* dari keluarga pola lama P6 (tidur →
  Body Battery tertinggi dan terisi, Gelombang 5). Ukuran hasilnya baru
  (titik terendah), arah dan kekuatannya konsisten dengan P6 — dibaca
  sebagai penguat keluarga pola itu, bukan pola yang sama sekali baru.
- Padanan pustaka: P12 (pelabelan Body Battery).

### 1.6 Hari berlangkah banyak diikuti tidur malam yang lebih pendek

- Angka bukti: kekuatan pola −0,42 dari 60 pasangan hari. Hari dengan
  langkah di atas nilai tengah (3.208): tidur malam sesudahnya nilai
  tengah 4,18 jam. Hari berlangkah lebih sedikit: 4,90 jam (selisih
  0,72 jam).
- Contoh tanggal (arah sebaliknya, hari sepi → tidur panjang):
  25 November (2.365 langkah → tidur 7,95 jam, terpanjang di data);
  15 Oktober (2.269 langkah → 7,38 jam); 4 November (2.289 → 7,18 jam).
- Perancu yang diakui: langkah adalah penanda hari aktif secara umum.
  Pola ini searah dengan pola lama P3b (hari berolahraga berat → tidur
  lebih pendek, −0,58) dan mungkin sebagian mencerminkan hal yang sama
  lewat penanda yang lebih kasar. Ia tidak membuktikan langkah itu
  sendiri yang memendekkan tidur.
- Padanan pustaka: tidak ada padanan langsung di pustaka proyek; tema
  bebannya dekat dengan P07/P09.

### 1.7 Malam sesudah tenis Selasa selalu pendek (pola jadwal mingguan)

- Angka bukti: tidur yang berakhir Rabu pagi — yaitu malam sesudah hari
  Selasa — nilai tengahnya 2,97 jam (8 malam), melawan 4,70 jam pada
  malam yang berakhir hari lain (52 malam). Selisih 1,73 jam; kekuatan
  pola kelompok −0,40.
- Fakta jadwalnya: kedelapan Selasa pada periode ini ada sesi tenis
  (9 sesi; satu Selasa punya 2 sesi). Sesi mulai antara 17.24–19.39 dan
  selesai paling larut 23.10 (10 November). Tidur pada kedelapan malam
  itu: 3,78; 2,05; 3,85; 1,97; 4,63; 1,39; 4,57; 2,15 jam — tidak satu
  pun mencapai 5 jam.
- Catatan kejujuran: pola ini *eksploratori* — terlihat lebih dulu dari
  tabel per hari, lalu diuji dengan ambang yang sama. Ia konsisten dengan
  pola lama P3e (hari tenis → tidur malam sesudahnya lebih pendek,
  −0,56), tetapi bentuknya khas personal: bukan tenis sesekali,
  melainkan jadwal tetap Selasa malam yang berbenturan dengan tidur.
- Padanan pustaka: P19 (beban dan pemulihan tenis); P04 (keteraturan
  tidur sebagai metrik perilaku).
- Artinya: bila ada satu tuas jadwal yang paling terlihat di datamu,
  inilah dia — malam Selasa–Rabu adalah titik tidur terlemahmu yang
  paling dapat diramalkan.

### 1.8 Malam dengan oksigen darah terendah sejalan dengan HRV yang lebih rendah

- Angka bukti: kekuatan pola +0,38 dari 59 malam. Sembilan malam dengan
  oksigen darah (SpO2) rata-rata 95% — nilai terendah yang tercatat —
  memiliki HRV nilai tengah 65, melawan 84,5 pada malam 96–98%.
- Contoh tanggal: 28 Oktober (95% → HRV 55); 21 Oktober (95% → 59);
  7 Oktober (95% → 60).
- Catatan kejujuran: SpO2 tidurmu hanya memiliki 4 nilai berbeda
  (95–98%) dan kelompok bawahnya kecil (9 malam), jadi pola ini lebih
  tipis daripada angka kekuatannya. Ia juga berasal dari alat dan malam
  yang sama dengan HRV. Jangan dibaca sebagai penilaian pernapasan atau
  kesehatan — hanya pola kebersamaan yang berulang.
- Padanan pustaka: padanan langsung tidak ada di pustaka proyek; panel
  malam P15 adalah konteks terdekatnya.

### 1.9 Beban olahraga dua hari bertumpuk sejalan dengan HRV malam sesudahnya yang lebih rendah

- Angka bukti: kekuatan pola −0,36 dari 60 pasangan. Bila total olahraga
  kemarin + hari ini di atas nilai tengah (sekitar 70 menit), HRV malam
  sesudahnya nilai tengah 75; di bawahnya 86,5 (selisih 11,5 poin).
- Contoh tanggal: 24 November (tumpukan 208 menit → HRV 44);
  3 November (195,5 menit → 50); 13 Oktober (118,7 menit → 50).
- Catatan kejujuran: pola bertumpuk ini *lebih lemah* daripada pola lama
  hari berat tunggal (P3a, −0,72). Artinya di datamu, yang paling
  menentukan HRV malam ini tampaknya adalah beratnya hari terakhir,
  bukan jumlah dua hari — tumpukan tetap terlihat, tetapi tidak menambah
  efek melebihi hari beratnya sendiri.
- Padanan pustaka: P07/P09 (beban akut–kronis sebagai konteks, bukan
  ramalan); P19 (jendela pemulihan tenis H+1/H+2).

### 1.10 Semakin lama terjaga di tengah tidur, semakin rendah skor tidur malam itu

- Angka bukti: kekuatan pola −0,34 dari 60 malam. Terjaga di atas nilai
  tengah (47 menit): skor nilai tengah 45. Di bawahnya: 56 (selisih 11).
- Contoh tanggal: 28 Oktober (terjaga 126 menit → skor 21, terendah di
  data); 14 Oktober (terjaga 100 menit → skor 23).
- Catatan kejujuran: sebagian pola ini *mekanis* — skor tidur Garmin
  memang memperhitungkan kegelisahan/terjaga, jadi keduanya bergerak
  bersama sebagian karena cara skor disusun (lihat P12 soal skor
  gabungan yang tidak transparan). Sisanya tetap informasi: malam
  terfragmentasi adalah malam berskor buruk di datamu.
- Padanan pustaka: konteks keteraturan/kualitas tidur P04 dan P06.

### 1.11 Detak jantung istirahat perlahan menurun sepanjang dua bulan

- Angka bukti: kekuatan tren waktu −0,31 dari 62 hari. Nilai tengah
  paruh pertama periode (1–31 Oktober): 52 denyut per menit; paruh
  kedua (1 November – 1 Desember): 51. Agregat bulanan (Lapisan 2,
  nilai tengah kanonis) searah: Oktober 52, November 51.
- Contoh tanggal: detak istirahat terendah 45 tercatat 27 November;
  tertinggi 60 pada 2 November (malam paling berat, lihat 1.1).
- Padanan pustaka: P01/P03 — tren dibaca terhadap baseline pribadi pada
  perangkat yang sama, bukan terhadap norma populasi (P02).
- Artinya: arahnya membaik dan konsisten di dua cara baca (tren harian
  dan agregat bulanan), tetapi besarnya kecil — satu denyut. Dibaca
  sebagai kecenderungan awal yang layak dipantau, bukan perubahan besar.
  Pasangannya, tren HRV (+0,29), *belum* lolos ambang dan dicatat di
  bagian ditahan.

> **Catatan koreksi gerbang statistik (SI-07, 3 Desember 2026):**
> Temuan ini dinilai ulang dengan gerbang statistik proyek (pingouin:
> selang kepercayaan 95% korelasi tidak boleh menyentuh 0 dan nilai-p
> harus lolos koreksi FDR dalam keluarga 30 uji laporan ini; data kini
> 64 hari, n pasangan 64). Hasilnya: kekuatan −0,28 dengan selang
> kepercayaan 95% −0,50 s.d. −0,04 — tidak menyentuh 0 — tetapi
> nilai-p sesudah koreksi FDR 0,057 (≥ 0,05). Temuan ini **gugur pada
> kaki FDR gerbang** dan sejak catatan ini berstatus **ditarik** untuk
> pemakaian berikutnya: jangan dikutip sebagai pola terbukti sampai
> data bertambah dan ia lolos kedua gerbang (ambang lama + gerbang
> statistik). Angka aslinya di atas tidak diubah — ini catatan susulan,
> bukan penulisan ulang sejarah. Bukti hitung:
> docs/learning/PENILAIAN_GERBANG.json.

### 1.12 Sesi olahraga sesudah hari istirahat berdetak lebih tinggi (bukti paling tipis)

- Angka bukti: detak rata-rata sesi pada hari yang didahului hari
  istirahat: nilai tengah 132 (20 hari). Pada hari yang didahului hari
  latihan: 124,5 (8 hari). Selisih 7,5 denyut; kekuatan pola kelompok
  −0,22.
- Peringatan kuat: ini temuan terbit yang paling tipis. Kelompok
  pembandingnya tepat di batas minimum (8 hari), dan campuran jenis
  olahraganya berbeda (hari sesudah latihan didominasi tenis; hari
  sesudah istirahat campuran lari dan tenis) — detak sesi sangat
  dipengaruhi jenis olahraga, jadi sebagian selisih ini bisa berasal
  dari campuran itu, bukan dari istirahatnya. Diterbitkan karena lolos
  ambang formal, tetapi jangan dipakai untuk keputusan sebelum data
  bertambah.
- Padanan pustaka: konteks pemulihan tenis P19 (longgar).

> **Catatan koreksi gerbang statistik (D108-G, 2 Desember 2026):**
> Pola ini diuji ulang dengan gerbang statistik baru proyek
> (pingouin: selang kepercayaan 95% korelasi tidak boleh menyentuh
> 0 dan nilai-p harus lolos koreksi FDR dalam keluarga 30 uji
> laporan ini; data kini 63 hari, n pasangan 29). Hasilnya:
> kekuatan −0,22 dengan selang kepercayaan 95% −0,54 s.d. 0,16 —
> **menyentuh 0** — dan nilai-p sesudah koreksi FDR 0,438
> (≥ 0,05). Pola ini **gugur pada gerbang baru** dan sejak
> catatan ini berstatus **ditahan** untuk pemakaian berikutnya:
> jangan dikutip sebagai pola terbukti sampai data bertambah dan
> ia lolos kedua gerbang (ambang lama + gerbang statistik).
> Angka aslinya di atas tidak diubah — ini catatan susulan, bukan
> penulisan ulang sejarah. Bukti hitung:
> docs/research/gerbang_retroaktif_hasil.json.

### 1.13 Stres puncak hari ini sejalan dengan tidur malam sesudahnya yang lebih pendek

- Angka bukti: kekuatan pola −0,34 dari 62 pasangan (Spearman; stres
  puncak hari itu vs durasi tidur malam sesudahnya, jeda 1 hari).
  Selang kepercayaan 95% −0,54 s.d. −0,10 — tidak menyentuh 0;
  nilai-p sesudah koreksi FDR dalam keluarga 30 uji laporan ini
  0,022.
- Riwayat statusnya: pada lintasan pertama pola ini ditahan —
  kekuatannya −0,297, tepat di bawah ambang 0,30 (lihat bagian 3) —
  dan dinilai ulang pada siklus SI-07, 3 Desember 2026, dengan data
  64 hari. Pada penilaian ulang ia lolos ambang lama (|kekuatan|
  ≥ 0,30) dan gerbang statistik sekaligus, sehingga sejak catatan
  ini berstatus terbit.
- Catatan metodis: uji banding-kelompok atas hubungan yang sama
  (pola lama P5 — hari berstres tinggi vs rendah) gagal gerbang
  pada data yang sama (kekuatan −0,13; selang kepercayaan
  menyentuh 0; nilai-p FDR 0,363). W08 adalah uji peringkat
  Spearman dengan jeda 1 hari; P5 adalah uji banding-kelompok. Dua
  uji yang sah atas satu hubungan dengan vonis berlawanan — baca
  W08 sebagai pola peringkat, bukan sebagai vonis atas hubungan
  itu secara umum.

> **Catatan koreksi gerbang statistik (SI-07, 3 Desember 2026):**
> Pola ini diuji ulang dengan gerbang statistik proyek (pingouin:
> selang kepercayaan 95% korelasi tidak boleh menyentuh 0 dan nilai-p
> harus lolos koreksi FDR dalam keluarga 30 uji laporan ini; data kini
> 64 hari, n pasangan 62). Hasilnya: kekuatan −0,34 dengan selang
> kepercayaan 95% −0,54 s.d. −0,10 — **tidak menyentuh 0** — dan
> nilai-p sesudah koreksi FDR 0,022 (< 0,05). Pola ini **lolos kedua
> gerbang** (ambang lama |kekuatan| ≥ 0,30 dan gerbang statistik) dan
> sejak catatan ini berstatus **terbit**. Status ini adalah **vonis
> gerbang dari siklus penilaian ulang SI-07 (3 Desember 2026, 08:45
> WIB)**: keluarga W hanya hidup di dokumen riset ini (D108-G) —
> tidak ada jalur kode yang membaca status terbit dari
> `docs/learning/PENILAIAN_GERBANG.json` ke pembangun snapshot,
> sehingga pola ini **tidak muncul di aplikasi**; satu-satunya tempat
> terbitnya yang sah adalah dokumen ini. Bukti hitung:
> docs/learning/PENILAIAN_GERBANG.json dan
> docs/research/KONFIRMASI_W08_2026-12-03.md.

---

## 2. Potret Pendukung (deskriptif, dihitung penuh, bukan klaim ambang)

### 2.1 Hari "deviasi ganda" muncul lebih sering daripada kebetulan bebas

Hari ketika detak istirahat berada di atas nilai tengah pribadimu (51,5)
*dan* HRV malamnya di bawah nilai tengahnya (82) pada hari yang sama:
terjadi **21 dari 60 hari**. Bila kedua tanda itu bebas satu sama lain,
harapannya sekitar 14 hari. Dari 21 hari itu, 9 (43%) adalah hari
sesudah hari berolahraga berat (≥90 menit) — padahal hanya 23% dari
seluruh hari yang berstatus sesudah hari berat. Konsentrasinya juga
berwaktu: 9 dari 21 hari deviasi ganda jatuh pada 9–21 Oktober, periode
awal yang memang paling berat. Bacaan jujurnya: kedua tanda pemulihan
itu memang cenderung memburuk *bersamaan* di datamu (konsisten dengan
trio malam 1.1–1.2), dan hari berat adalah salah satu pendahulu
seringnya — bukan satu-satunya. Konteks pustaka: penanda deviasi
multi-sinyal P22/P23/P11.

### 2.2 Skor tidur menjenuh di atas 5 jam

Nilai tengah skor tidur menurut lama tidur malam itu:

| Lama tidur | Jumlah malam | Nilai tengah skor |
|---|---|---|
| Di bawah 4 jam | 17 | 33 |
| 4 – di bawah 5 jam | 25 | 51 |
| 5 – di bawah 6 jam | 12 | 62,5 |
| 6 jam atau lebih | 6 | 63 |

Lompatan skor yang besar terjadi saat tidur melewati 4 lalu 5 jam; di
atas 5 jam, tambahan durasi hampir tidak lagi menaikkan skor. Dengan
kata lain, di datamu "kerugian skor" terkonsentrasi pada malam-malam
sangat pendek — yang paling sering adalah malam Selasa–Rabu (1.7).

### 2.3 Potret dua bulan (Lapisan 2, nilai tengah)

| Ukuran | Oktober (31 hari) | November (30 hari) | Bacaan |
|---|---|---|---|
| Skor tidur | 45 | 51,5 | membaik |
| Body Battery tertinggi | 65 | 75 | membaik |
| Body Battery terendah | 5 | 10 | membaik |
| Durasi tidur | 4,31 jam | 4,67 jam | sedikit membaik |
| Stres rata-rata | 28 | 25,5 | sedikit membaik |
| Detak istirahat | 52 | 51 | sedikit membaik (lihat 1.11) |
| HRV malam | 81 | 84,5 | sedikit membaik (trennya belum lolos ambang) |
| Langkah | 3.569 | 2.922 | menurun |
| Napas tidur | 16/menit | 16/menit | datar — tidak ada perubahan |
| Proporsi tidur dalam | 17,4% | 16,3% | berubah kecil, tidak diklaim |

November lebih pulih pada hampir semua sinyal pemulihan, sementara
aktivitas harian (langkah) menurun. Keduanya dicatat apa adanya; data
ini tidak bisa memberi tahu mengapa.

---

## 3. Yang Ditahan (dihitung penuh, belum lolos ambang)

| # | Hipotesis | Angka | Alasan ditahan |
|---|---|---|---|
| W01a | Tidur akhir pekan lebih panjang | +0,20 jam (42 vs 18 malam) | Selisih di bawah ambang berarti 0,3 jam; kekuatan peringkat hanya 0,10 |
| W01b | Langkah akhir pekan lebih banyak | Nilai tengah +1.314 langkah, tetapi peringkat kelompok berlawanan arah (−0,05) | Median menipu: langkah hari kerja bertumpuk di dua kutub (hari sangat sepi dan hari tenis), jadi selisih median tidak mewakili pola |
| W01c | Stres akhir pekan berbeda | +0,5 poin | Di bawah ambang berarti 2 poin |
| W04 | Olahraga pagi vs sore/malam → tidur malam sesudahnya | 3,61 vs 3,78 jam | Sesi pagi hanya 6 hari (di bawah minimum 8); selisih kecil |
| W04b | Olahraga pagi vs sore/malam → skor tidur | 37 vs 39 | Sama: kelompok pagi hanya 6 hari |
| W06a | Proporsi tidur dalam → skor tidur | −0,23 | Di bawah ambang kekuatan 0,30 |
| W06b | Proporsi tidur dalam → HRV | +0,12 | Terlalu lemah |
| W07a | Menit terjaga → stres hari itu | +0,07 | Hampir tidak ada pola |
| W08 | Stres puncak hari ini → tidur malam sesudahnya lebih pendek | −0,34 (n=62); SK95 [−0,54, −0,10]; pFdr 0,022 | **PINDAH ke terbit — lihat 1.13.** Lolos ambang lama (≥ 0,30) dan gerbang statistik pada penilaian ulang SI-07, 3 Des 2026 (data 64 hari). Angka lintasan pertama (−0,297; selisih nilai tengah −0,38 jam) tercatat di 1.13 sebagai riwayat. |
| W12 | Tidur → langkah keesokan harinya (varian jeda dari pola lama P1c) | +0,02 | Tidak ada pola; selisih median belah-duanya (+903 langkah) tidak didukung peringkat sama sekali |
| W13 | Detak rata-rata sesi → HRV malam sesudahnya | −0,02 (27 hari berolahraga) | Intensitas detak tidak menambah informasi di luar durasi olahraga (bandingkan pola lama P3a) |
| W15a | Durasi sesi sesudah istirahat vs sesudah latihan | −10,6 menit | Di bawah ambang berarti 15 menit |
| W17:resting_hr | Tren detak istirahat menurun seiring waktu (temuan 1.11, dinilai ulang) | −0,28 (n=64); SK95 [−0,50, −0,04]; pFdr 0,057 | **DITARIK dari terbit** — gugur kaki FDR pada penilaian ulang SI-07, 3 Des 2026 (SK95 tidak menyentuh 0, tetapi pFdr 0,057 ≥ 0,05). Angka asli 1.11 tidak diubah — lihat catatan koreksi di 1.11. |
| W17-HRV | Tren HRV membaik seiring waktu | +0,29 (60 malam) | Tepat di bawah ambang 0,30 — pantau, jangan klaim dulu |
| W17-lain | Tren waktu tidur (+0,15), langkah (−0,07), stres (−0,26), napas tidur (−0,09), skor tidur (+0,23) | — | Semua di bawah ambang kekuatan |

Dua pelajaran metodis dari daftar ini: (1) selisih nilai tengah saja bisa
menipu (W01b, W12) — karena itu pemeriksaan peringkat kini menjadi syarat
terbit untuk pola kelompok di lintasan ini; (2) dua hipotesis (W08 dan
tren HRV) duduk tepat di bawah ambang dan adalah kandidat uji ulang
pertama saat data bertambah beberapa pekan.

Pembaruan 3 Desember 2026: W08 sudah diuji ulang pada siklus SI-07
(data 64 hari) dan pindah ke terbit (lihat 1.13); tren HRV (W17-HRV)
tetap ditahan pada penilaian yang sama; temuan 1.11 (W17:resting_hr)
ditarik pada penilaian yang sama (lihat catatan koreksi di 1.11).

---

## 4. Keunikan Personal (dari seluruh riwayat, Lapisan 3)

- **Tenis adalah olahraga utamamu dengan jarak besar.** 2.001 dari 3.177
  menit olahraga tercatat (63%) adalah tenis. Nilai tengah satu sesi
  tenis: 166 menit — hampir tiga jam. Sembilan dari 14 sesi jatuh pada
  hari Selasa, selalu sore–malam (mulai 15.00–21.00; sesi Selasa mulai
  17.24–19.39).
- **Malam terpendekmu selalu malam Selasa–Rabu** (lihat 1.7). Tidur
  terpendek di seluruh data — 1,39 jam pada 11 November — adalah malam
  sesudah sesi tenis 242 menit yang selesai sekitar 23.10 pada
  10 November.
- **Tidurmu pendek secara kronis pada periode ini.** 42 dari 60 malam
  tercatat (70%) di bawah 5 jam; hanya 3 malam mencapai 7 jam. Rentetan
  malam di bawah 5 jam terpanjang: 6 malam beruntun, 2–7 Oktober. Tidur
  terpanjang 7,95 jam (26 November) sekaligus menghasilkan skor tidur
  tertinggimu, 88.
- **Hari terbesarmu adalah hari bersepeda.** Minggu 25 Oktober: 102,5 km,
  319 menit, 2.053 kalori — sesi tunggal terlama dan terjauh di data,
  melampaui sesi tenis terlama (248 menit, 27 Oktober).
- **Rekor langkah 13.154 pada Minggu 15 November** — dan menariknya,
  stres hari itu termasuk yang terendah (15). Hari berlangkah terbanyakmu
  bukan hari yang berat secara stres.
- **Satu malam paling berat terukur: 2 November.** Tidur 1,88 jam, napas
  tidur tertinggi (19/menit), detak istirahat tertinggi (60), HRV 60.
  Beberapa sinyal terburuk berkumpul pada malam yang sama — contoh
  nyata trio malam pada temuan 1.1–1.2.
- **HRV terendah 44 pada 25 November** (tidur 2,15 jam, napas 17/menit)
  — dan malam berikutnya justru tidur terpanjangmu (7,95 jam,
  26 November). Malam terburuk dan malam terbaikmu berdampingan.
- **Hari-hari awal Oktober adalah periode terberatmu** (konsentrasi
  deviasi ganda 9–21 Oktober, rentetan tidur pendek 2–7 Oktober), dan
  tiga hari beruntun 4–6 Oktober masing-masing memiliki dua sesi
  olahraga — termasuk satu fragmen sesi tenis 0,1 menit pada 6 Oktober
  pukul 21.41 yang hampir pasti rekaman tak sengaja (catatan kualitas
  data, bukan pola).
- **Catatan kejujuran rekor:** langkah paling sedikit (248 pada
  1 Oktober) *bukan* rekor yang sah — 1 Oktober adalah hari pertama
  pencatatan (data tidur hari itu pun kosong), hampir pasti hari
  parsial. Ia dikeluarkan dari daftar keunikan.

---

## 5. Ide Tindak Lanjut (bahan ronde proposal agen)

1. **Trio Sinyal Malam di kartu pagi**: tampilkan napas tidur bersama
   HRV dan detak istirahat sebagai satu kelompok baca (temuan 1.1–1.2),
   dengan penanda malam ketika ketiganya menyimpang bersamaan —
   respirasi saat ini adalah sinyal kuat yang paling kurang dipakai.
2. **Konteks "malam tenis" pada wawasan Rabu**: wawasan harian Rabu
   pagi menyebut jadwal Selasa malam sebagai konteks tidur pendek
   (temuan 1.7), dibingkai sebagai pola jadwal, bukan nasihat medis.
3. **Penanda tumpukan beban 2 hari** (temuan 1.9) sebagai konteks
   pendamping di samping rasio beban yang sudah ada — dengan label
   jujur bahwa efeknya lebih lemah dari hari berat tunggal.
4. **Penghitung hari deviasi ganda bulanan** (bagian 2.1) sebagai
   perluasan penanda deviasi yang sudah ada: berapa hari bulan ini
   kedua tanda pemulihan memburuk bersamaan, dan berapa di antaranya
   sesudah hari berat.
5. **Grafik skor vs durasi tidur** (bagian 2.2) di halaman tren:
   menunjukkan titik jenuh skor di atas 5 jam dari data pengguna
   sendiri.
6. **Isian catatan kejadian hidup**: catatan sakit/perjalanan masih
   kosong total, sehingga tidak ada pola deviasi yang bisa disaring
   perancunya (bandingkan kebutuhan label pada P10/P22/P23). Usulan:
   pengingat isian ringan satu ketuk sesudah hari deviasi ganda.
7. **Uji ulang terjadwal W08 dan tren HRV** (bagian 3) setiap data
   bertambah ±14 hari — keduanya tepat di bawah ambang dan bisa
   berubah status dengan bukti baru. (Dilakukan 3 Desember 2026 pada
   siklus SI-07: W08 berubah status menjadi terbit, tren HRV tetap
   ditahan, temuan 1.11 ditarik.)

---

## Lampiran Teknis

### Metode

- Sumber: `history.db` salinan, dibuka `mode=ro` + `PRAGMA query_only`.
  Tabel yang dipakai: `daily` (62 baris), `activities` (31 sesi).
  Tidak ada penulisan apa pun ke basis data.
- Semantik tanggal identik dengan prototipe penghubung Gelombang 5:
  `sleep_seconds(D)` dan `hrv_last_night(D)` adalah malam yang berakhir
  pagi D; ukuran lain `daily(D)` adalah hari D; aktivitas D terjadi
  siang D; "malam sesudah hari D" = tidur tercatat D+1. Pasangan dibuang
  bila salah satu sisi kosong (NULL).
- Statistik: korelasi peringkat Spearman manual (peringkat rata-rata
  untuk nilai kembar), nilai tengah (median) untuk semua banding
  kelompok dan agregat bulanan (kanonis Lapisan 2 proyek), belah-dua
  pada nilai tengah prediktor untuk selisih kelompok pendamping
  korelasi. Murni Python `statistics`, tanpa pandas/scipy.
- Ambang terbit (sama semangatnya dengan Gelombang 5): klaim hubungan
  mensyaratkan n ≥ 20 pasangan, |Spearman| ≥ 0,30, dan |selisih median
  belah-dua| ≥ ambang praktis metrik hasil (detak istirahat 1 bpm, HRV
  3 ms, tidur 0,3 jam, stres 2 poin, Body Battery 3 poin, langkah 500,
  skor tidur 3 poin, respirasi 0,5/menit, SpO2 0,5%). Pola kelompok
  mensyaratkan n ≥ 8 per kelompok, selisih median ≥ ambang praktis,
  *dan* pemeriksaan peringkat indikator kelompok: |rho| ≥ 0,20 dengan
  arah searah selisih median (syarat tambahan lintasan ini, lahir dari
  kasus W01b/W12).
- Contoh tanggal dipilih deterministik: pasangan dengan hasil paling
  ekstrem searah pola, maksimal 3.
- Verifikasi silang manual yang dilakukan: peringkat rata-rata kelompok
  akhir pekan vs hari kerja (32,1 vs 30,1 dari 62 — mengonfirmasi
  penahanan W01b); rincian 9 malam SpO2 95%; rincian sesi tenis Selasa
  beserta jam selesai dan tidur malam sesudahnya untuk kedelapan
  Selasa; titik data 2 November dan 25 November dibaca langsung dari
  tabel.

### Batas jujur analisis ini

- Satu orang, 62 hari. Semua temuan adalah pola asosiasi di dalam data
  pengguna sendiri; tidak ada yang membuktikan sebab-akibat, dan tidak
  ada yang merupakan penilaian medis.
- 28 hipotesis diuji pada data yang sama (uji berganda): dengan jumlah
  uji sebanyak itu, sebagian pola yang lolos ambang bisa saja kebetulan.
  Ambang yang dipakai sama dengan standar proyek, tetapi temuan
  eksploratori (1.7) dan yang paling tipis (1.12) harus dibaca dengan
  kehati-hatian ekstra.
- Catatan kejadian hidup kosong (0 baris): hari sakit, perjalanan, atau
  perancu lain tidak dapat disaring dari hitungan mana pun.
- Jam mulai tidur hanya tercatat 14 dari 62 malam, sehingga pola soal
  *waktu* tidur (tidur larut, titik tengah) belum dapat diuji secara
  adil — keteraturan tidur di sini hanya dibaca dari durasi dan jadwal
  mingguan.
- Napas, SpO2, HRV, dan skor tidur berasal dari alat dan malam yang
  sama; kopling pengukuran tidak dapat dipisahkan dari kopling
  fisiologis dengan data agregat harian. Skor tidur dan Body Battery
  adalah skor gabungan Garmin yang rumusnya tidak dipublikasikan (P12).
- Aktivitas berbasis basis data: satu sesi tenis 1 Desember (246 menit)
  yang ada di snapshot belum tersimpan di tabel `activities` (tercatat
  pada laporan Gelombang 5), jadi tidak ikut hitungan aktivitas di
  sini; pasangan hari terakhir memang gugur karena tidak ada hari
  sesudahnya.
- Hari tepi: 1 Oktober adalah hari parsial awal pencatatan; 1 Desember
  adalah hari terakhir (lengkap sebagai hari, tetapi tanpa pasangan
  D+1).

### Cara mengulang

```
cd ~/workspace/garmin_base_graph/docs/research
python3 wawasan_pertama_analisis.py
```

Skrip menulis ulang `wawasan_pertama_hasil.json` (seluruh angka mentah
lintasan ini) dan mencetak JSON yang sama ke layar. Basis data dibuka
hanya-baca; menjalankan ulang pada data yang sama menghasilkan angka
yang identik.
