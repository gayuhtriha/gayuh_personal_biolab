# Audit Algoritma Mendalam — Bagian Strain, Recovery, Sports & Completeness

Peran penulis: agen audit Data-Ingestion + Computation.
Wilayah: `strain_recovery.py` (Physical Strain, label kesiapan, Sleep Debt lama), `sports_summary.py` (termasuk asal-usul ACWR), `completeness.py` (kelas kelengkapan hari).
Metode: baca kode produksi apa adanya + hitung ulang dari `history.db` secara read-only (`mode=ro`), rentang penuh 62 hari (2026-10-01 s.d. 2026-12-01), 31 aktivitas. Semua angka di dokumen ini adalah output skrip pendamping `docs/research/analysis_strain.py` (dapat dijalankan ulang: `python3 docs/research/analysis_strain.py`); skrip mengimpor modul produksi (`strain_recovery`, `wave1_features`) tanpa memodifikasinya, jadi rumus yang diuji adalah rumus yang benar-benar berjalan. Tidak ada kode live, config, tes, snapshot, DECISIONS, atau CHANGELOG yang diubah dalam ronde ini.

Catatan antarmuka modul tetangga (di luar cakupan, hanya konteks): `ambient_strain.py` bekerja pada seri intraday `hr_series`/`bb_series` dan matriks blok waktu mingguan — ia tidak membaca blok Physical Strain dan blok Physical Strain tidak membaca keluarannya. Satu-satunya titik temu konseptual adalah definisi "tidak dipakai" (`no_wear` = tanpa sampel HR pada blok ±6 menit), yang relevan untuk Temuan T-01/T-08 di bawah.

---

## 1. Rumus Persis Hasil Ekstraksi Kode

### 1.1 Beban aktivitas & ACWR — `strain_recovery.py`

- Beban satu aktivitas: `beban = (duration_seconds/60) × (avg_hr / hrMaks)`, `hrMaks = 195` dari config `pribadi.hrMaks`. Cadangan: bila `avg_hr` kosong dipakai `max_hr/hrMaks`. Aktivitas tanpa HR sama sekali dilewati dari beban (dihitung di `info.aktivitasTanpaHrDilewati`); aktivitas tombstone (`deleted_in_garmin`) diabaikan. Pada data nyata: 31 aktivitas, 0 tanpa HR, 0 dilewati.
- Beban harian = jumlah beban aktivitas pada tanggal kalender itu; hari tanpa aktivitas = 0,0 secara eksplisit (peta diisi 0,0 untuk semua tanggal pada rentang).
- **ACWR (coupled, terbukti dari kode `compute_acwr`):**

  ```
  akut   = rata-rata beban harian 7 hari terakhir  (day-6 .. day, termasuk hari target)
  kronis = rata-rata beban harian 28 hari terakhir (day-27 .. day, termasuk hari target DAN termasuk 7 hari akut)
  ACWR   = akut / kronis
  fallback = 1,0 bila jumlah hari berbeban di jendela kronis < 7 ATAU rata-rata kronis = 0
  ```

  Rata-rata dihitung atas **hari kalender** (pembagi tetap 7 dan 28), bukan atas hari latihan. Jadi ACWR di sini **coupled menurut definisi klasik** (akut adalah bagian dari kronis) dan berbasis **durasi × fraksi HR rata-rata** — bukan TRIMP Banister (tidak ada eksponensial HR, tidak ada faktor jenis kelamin/intensitas), bukan sRPE (tidak ada RPE), dan bukan `activityTrainingLoad` Garmin.
- `trimp_48h_z`: z-score (mean/SD **populasi**, bukan robust) dari jumlah beban 48 jam (hari itu + hari sebelumnya) terhadap distribusi 28 jumlah bergulir 48 jam terakhir; SD = 0 → z = 0. Nama "trimp" di sini adalah label untuk jumlah beban 48 jam di atas, bukan TRIMP fisiologis.

### 1.2 Koordinat kuadran & label kesiapan — `strain_recovery.py`

```
x = clamp(0,5 + 0,35 × ((ACWR − 1)/0,4) + 0,15 × clamp(trimp_48h_z, −2, 2),  0,08..0,92)
y = clamp(0,5 + 0,20 × (0,50 × clamp(hrv_z, −2,5, 2,5)
                      + 0,30 × clamp(sleep_z, −2,5, 2,5)
                      − 0,20 × clamp(stress_z, −2,5, 2,5)),  0,08..0,92)
```

- `hrv_z/sleep_z/stress_z` dibaca dari `derived_daily` (mesin baseline `baselines.py`: median 28 hari + MAD × 1,4826, jendela hanya hari SIANG PENUH/STANDAR + FINAL).
- Bila `hrv_z` null: bobot y menjadi tidur 0,55 dan −stres 0,45. Bila `sleep_z` **atau** `stress_z` null: hari itu **tanpa titik** (`valid=False`) — tidak ada titik palsu; ini desain jujur yang dipertahankan.
- Kuadran: x<0,5 & y≥0,5 = PRIMED; x≥0,5 & y≥0,5 = MECHANICAL_FATIGUE; x<0,5 & y<0,5 = NEURAL_DRAG; selainnya REDLINE.
- Hysteresis 0,04: bila `|x−0,5| < 0,04` **ATAU** `|y−0,5| < 0,04`, kuadran hari valid sebelumnya diwariskan (koordinat tidak berubah).
- Sub-diagnosa deterministik: NEURAL_DRAG → SLEEP_DEBT_DOMINANT bila `sleepDebtHours ≥ 1,5` selainnya SYMPATHETIC_STRESS_DOMINANT; MECHANICAL_FATIGUE → PERIPHERAL_LOAD selalu; REDLINE → SYSTEMIC_OVERREACH selalu; PRIMED → OPTIMAL_READINESS selalu. Artinya sub-diagnosa tidak menambah informasi di luar kuadran, kecuali pada cabang NEURAL_DRAG.
- `trajectoryPattern`: prioritas tetap PROLONGED_OVERREACH (≥3 REDLINE berurutan) > IDEAL_SUPERCOMPENSATION (PRIMED→MECHANICAL_FATIGUE→PRIMED) > RECOVERING_MUSCLE_LAGGING_NERVE > NON_TRAINING_STRESS_DROP > STEADY_STATE.
- Justifikasi sumber: seluruh skema kuadran, bobot 0,35/0,15/0,50/0,30/0,20, clamp, dan hysteresis adalah **konvensi ad hoc internal (D37)** — tidak ada paper di `docs/research/PAPER_RESEARCH_2026.md` yang memvalidasi peta kuadran ini, bobotnya, atau labelnya. Paper yang relevan hanya menopang komponennya secara longgar: P07/P09 (ACWR sebagai konteks, bukan prediktor), P03 (HRV sebagai penyesuai beban), P12 (skor komposit proprietary tidak tervalidasi — peringatan yang berlaku juga untuk skor komposit buatan sendiri ini).

### 1.3 Sleep Debt lama — `strain_recovery.py` (D39)

```
sleepDebtHours = round(max(0, 7,0 − jam tidur tanggal target), 1)
```

Hanya defisit **semalam** tanggal target, terhadap target tetap **7,0 jam** (konstanta kode `SLEEP_TARGET_HOURS`, bukan config). Nilai tidur dari `derived_daily` metrik tidur, cadangan `daily.sleep_seconds`. **Data tidur absen → 0,0** (dikomentari "tidak ada klaim defisit tanpa data"). Status temuan ini: lihat T-07 — ronde ini tertulis saja, tanpa usulan perubahan kode.

### 1.4 `sports_summary.py` — asal-usul ACWR & isi modul

- **Modul ini TIDAK menghitung ACWR.** `compute_block` menerima `strain_block` yang sudah dihitung `build_snapshot` dari `strain_recovery.compute_block`, dan `_ai_insight` hanya membaca `strain["acwr"]` + `today.quadrantLabel`. Jadi satu-satunya definisi ACWR di seluruh pipeline adalah definisi coupled di §1.1. Telusuran ini menutup pertanyaan asal-usul: tidak ada definisi kedua yang bersembunyi di modul lain.
- Narasi AI olahraga memakai ambang yang sama dengan pita literatur P07: `ACWR < 0,8` → "di bawah kebiasaan … ruang untuk menambah beban"; `0,8 ≤ ACWR ≤ 1,3` → "berada dalam kisaran … terjaga seimbang"; `> 1,3` → "di atas kebiasaan … waspadai akumulasi kelelahan". (Teks terbit memakai frasa "kisaran kebiasaan kronismu", bukan klaim "aman" — pelabelan ini sudah hati-hati dan sesuai peringatan P07/P09.)
- Isi lain modul: total sesi/durasi (menit per aktivitas dibulatkan dulu lalu dijumlahkan — total dan per cabang konsisten), jarak, pace hanya untuk kategori berbasis jarak, dan `hrZonesPct` dari seri detail aktivitas: zona berbasis % `hrMaks` (Z1 <60, Z2 60–<70, Z3 70–<80, Z4 80–<90, Z5 ≥90), berbobot durasi antar-sampel `directTimestamp`, sampel HR None/≤0 dibuang, persen integer diselaraskan metode sisa-terbesar agar berjumlah tepat 100.

### 1.5 Kelengkapan hari — `completeness.py` (v2.3)

```
jam_tidur        = sleep_seconds/3600        (null diperlakukan 0 pada hitungan jam)
jam_bangun       = 24 − jam_tidur
jam_pakai_bangun = measurableAwakeDuration/3600   (proksi utama, dari Garmin)
cakupan_bangun   = jam_pakai_bangun / jam_bangun
proksi 1         = ((stress total − uncategorized) + durasi aktivitas − tidur)/3600
proksi 2         = sampel HR di luar jendela tidur × 2 menit
```

- MALAM: LENGKAP = record tidur ada + HRV + Body Battery selama tidur (kehadiran field `bodyBatteryDuringSleep`, nilai 0 tetap tersedia) + respirasi tidur; PARSIAL = tidur ada, ada yang hilang; KOSONG = tidak ada record tidur.
- SIANG: PENUH = `cakupan ≥ 0,90`; STANDAR = `jam_pakai ≥ 7,0 jam` (config salinan saat ini; default kode 8,0); PARSIAL = `jam_pakai ≥ 2,0 jam`; KOSONG di bawah itu. Ambang tersimpan per baris (`thresholds_json`, `rule_version`) — ketertelusuran ini valid dan dipertahankan.
- Status menilai data **terekam**, bukan nilai metrik (aturan D.1 di docstring) — prinsip yang benar.
- Penanda "perlu konfirmasi" (tidur <3 jam; jam pakai menyimpang >3 jam dari median profil 28 hari per jenis hari kerja/pekan; selisih proksi) tidak mengubah status; selisih proksi dinilai **relatif terhadap offset pribadi** (median selisih 28 hari), bukan absolut — lihat validasi di T-08.
- Konsumen status: `baselines.py` hanya memasukkan hari PENUH/STANDAR + FINAL ke jendela baseline (saringan anti-bias); kalibrasi ambang hanya memakai tanggal FINAL dan mengecualikan hari berjalan.

---

## 2. Distribusi Nyata 62 Hari (output `analysis_strain.py`)

### 2.1 Label kesiapan (kuadran)

`derived_daily` tersimpan hanya mencakup 15 tanggal (2026-11-17 s.d. 2026-12-01), karena `baselines.compute_and_store` hanya menulis 14 tanggal target bergulir terakhir. Akibatnya titik kuadran hanya dapat dihitung untuk **15 dari 62 hari (24,2%)**; 47 hari pertama berstatus tidak valid (bukan nol, bukan ditebak — memang tidak ada z-score tersimpan).

| Kuadran | Mentah (sebelum hysteresis) | Setelah hysteresis | % final dari 15 hari valid |
|---|---|---|---|
| PRIMED | 8 | 10 | 66,7% |
| NEURAL_DRAG | 4 | 3 | 20,0% |
| REDLINE | 2 | 2 | 13,3% |
| MECHANICAL_FATIGUE | 1 | 0 | 0,0% |

Sub-diagnosa atas 15 hari valid yang sama: OPTIMAL_READINESS 10 (66,7%), SLEEP_DEBT_DOMINANT 3 (20,0%), SYSTEMIC_OVERREACH 2 (13,3%), PERIPHERAL_LOAD 0, SYMPATHETIC_STRESS_DOMINANT 0. Pola lintasan seluruh jendela valid: STEADY_STATE. Snapshot terbit 2026-12-01 konsisten dengan hitung ulang ini: 7 hari terakhir PRIMED 4×, NEURAL_DRAG 3×; hari target PRIMED / OPTIMAL_READINESS, ACWR 0,161, Sleep Debt lama 2,5 jam.

Tidak ada label yang menembus ambang >80%, tetapi dua konsentrasi patut dicatat: PRIMED+OPTIMAL_READINESS mendominasi dua pertiga hari valid, dan MECHANICAL_FATIGUE **dihapus hysteresis** (1 → 0) — lihat T-05.

### 2.2 ACWR harian (coupled, persis kode produksi)

| Statistik | Seluruh 62 hari | Tanpa 11 hari fallback |
|---|---|---|
| Minimum | 0,161 | 0,161 |
| Median | 1,002 | 1,035 |
| Mean | 1,162 | 1,197 |
| Maksimum | 2,694 | 2,694 |
| Zona <0,8 | 8 hari (12,9%) | 8 hari (15,7%) |
| Zona 0,8–1,3 | 34 hari (54,8%) | 23 hari (45,1%) |
| Zona >1,3 | 20 hari (32,3%) | 20 hari (39,2%) |

Konteks beban: beban harian median **0,0**, mean 32,6, maksimum 207,7; **34 dari 62 hari (54,8%) tanpa beban sama sekali**, hanya 28 hari berbeban dari 31 aktivitas. Sebelas hari pertama (2026-10-01 s.d. 2026-10-11) adalah **fallback konstan 1,0** (hari berbeban di jendela kronis <7) — bukan pengukuran, tetapi semuanya jatuh di zona tengah "seimbang".

### 2.3 Kelas kelengkapan (tersimpan, 62 hari)

| Dimensi | Kelas | Jumlah | % |
|---|---|---|---|
| Siang | PENUH | **0** | 0,0% |
| Siang | STANDAR | 51 | 82,3% |
| Siang | PARSIAL | 11 | 17,7% |
| Siang | KOSONG | 0 | 0,0% |
| Malam | LENGKAP | 60 | 96,8% |
| Malam | PARSIAL | 0 | 0,0% |
| Malam | KOSONG | 2 | 3,2% |

Cakupan bangun: minimum 0,105, median 0,607, mean 0,568, **maksimum 0,896** — tidak satu pun hari mencapai ambang PENUH 0,90 (0 dari 62). Jam pakai bangun: median 12,05 jam, mean 11,15 jam, rentang 2,03–19,47 jam. Hari yang lolos saringan baseline (PENUH/STANDAR + FINAL): 50 hari. Finalitas: FINAL 59, SEMENTARA 3.

Contoh hari nyata:

- Cakupan tertinggi: 2026-10-03 — jam pakai 19,47 jam, tidur hanya 2,28 jam, cakupan 0,896, tetap STANDAR (kurang 0,004 dari PENUH).
- Cakupan terendah: 2026-11-22 — jam pakai 2,03 jam, cakupan 0,105, PARSIAL; 2026-10-01 — jam pakai 3,65 jam, tidur tidak terekam (null), PARSIAL.
- Hari target snapshot 2026-12-01 tersimpan PARSIAL dengan jam pakai 3,53 jam dan flag `berjalan=1` — status hari berjalan yang memang belum final (finalitas SEMENTARA), dan kode kalibrasi/profil sudah mengecualikan kategori ini.

---

## 3. ACWR: Bukti Coupled & Uji Sensitivitas Metode Lawan

**Bukti coupled (dari kode, bukan dari nama):** di `compute_acwr`, jendela kronis adalah `day-27..day` dan jendela akut adalah `day-6..day` — jendela akut adalah himpunan bagian persis dari jendela kronis. Setiap beban akut ikut menaikkan penyebutnya sendiri. Ini coupled menurut definisi literatur (P07 mencatat kedua cara hitung beredar dan hasilnya tidak dapat dipertukarkan tanpa label).

**Beban dari metrik apa:** durasi (menit) × `avg_hr/hrMaks` per aktivitas, dijumlahkan per hari kalender. Bukan TRIMP, bukan sRPE, bukan `activityTrainingLoad` Garmin (kolom itu tidak ada di tabel `activities` history.db; nilai training load hanya hidup di payload raw/snapshot per aktivitas).

**Hitung ulang metode lawan** (di skrip, `acwr_uncoupled`): akut 7 hari yang sama dibagi rata-rata **21 hari sebelum jendela akut** (`day-27..day-7`, jendela total sama 28 hari, akut tidak ikut kronis); varian kedua memakai 28 hari sebelum akut (`day-34..day-7`). Hasil 14 hari terakhir (2026-11-18 s.d. 2026-12-01):

| Tanggal | Coupled | Uncoupled-21 | Uncoupled-28 | Zona berubah? |
|---|---|---|---|---|
| 2026-11-18 | 1,003 | 1,004 | 1,076 | tidak |
| 2026-11-19 | 1,033 | 1,044 | 1,076 | tidak |
| 2026-11-20 | 0,920 | 0,896 | 0,955 | tidak |
| 2026-11-21 | 0,920 | 0,896 | 0,955 | tidak |
| 2026-11-22 | 0,831 | 0,787 | 0,740 | **ya** (0,8–1,3 → <0,8) |
| 2026-11-23 | 0,831 | 0,787 | 0,740 | **ya** (0,8–1,3 → <0,8) |
| 2026-11-24 | 1,058 | 1,079 | 0,950 | tidak |
| 2026-11-25 | 0,642 | 0,574 | 0,527 | tidak |
| 2026-11-26 | 0,642 | 0,574 | 0,542 | tidak |
| 2026-11-27 | 0,745 | 0,687 | 0,650 | tidak |
| 2026-11-28 | 0,816 | 0,769 | 0,650 | **ya** (0,8–1,3 → <0,8) |
| 2026-11-29 | 0,694 | 0,630 | 0,619 | tidak |
| 2026-11-30 | 0,694 | 0,630 | 0,619 | tidak |
| 2026-12-01 | 0,161 | 0,125 | 0,127 | tidak |

Ringkasan sensitivitas: selisih absolut |uncoupled − coupled| median **0,044**, maksimum **0,068**; zona narasi berubah pada **3 dari 14 hari (21,4%)** — semuanya hari yang coupled-nya memang dekat batas 0,8 (0,816–0,831). **Kesimpulan narasi hari target tidak berubah**: 2026-12-01 tetap zona <0,8 pada ketiga metode (0,161 / 0,125 / 0,127), sehingga kalimat terbit "ACWR 0,16 menunjukkan beban akut di bawah kebiasaan kronismu … ada ruang untuk menambah beban secara bertahap" kokoh terhadap pilihan metode. Yang berubah hanyalah kalimat hari-hari perbatasan: dengan uncoupled, 22/23/28 Nov akan terbaca "di bawah kebiasaan" alih-alih "terjaga seimbang".

Peringatan arah sebaliknya: uncoupled pada 62 hari penuh jauh lebih tidak stabil (maksimum 15,247 vs coupled 2,694) karena pada awal seri penyebut 21-hari-sebelum-akut nyaris nol pada pola latihan jarang. Coupled di sini justru menjadi penstabil. Kesimpulan audit: **pertahankan coupled**, tambahkan label metode pada tampilan (lihat T-02).

---

## 4. Bias Data Hilang & Pola Pakai (ground truth user)

Ground truth: jam **tidak dipakai malam setelah pulang kerja sampai menjelang tidur**, dipakai saat kerja dan saat tidur. Jendela malam non-wear itu kira-kira 4–5 jam dari jam bangun.

- **Completeness siang secara struktural menghukum pola ini.** Penyebut cakupan adalah seluruh jam bangun (`24 − jam_tidur`; dengan tidur rata-rata 4,49 jam, penyebut ≈ 19,5 jam). Agar PENUH (cakupan ≥0,90) user harus terukur memakai jam ≥ ±17,6 jam bangun — praktis mustahil bila 4–5 jam malam sengaja tidak dipakai, dan terbukti empiris: maksimum 62 hari hanya 0,896. Kelas PENUH adalah **kelas mati** untuk user ini (T-01). Efek lanjutannya terbatas tetapi nyata: untungnya saringan baseline menerima STANDAR juga, jadi baseline tidak kelaparan data (50 hari lolos); yang hilang adalah makna diferensiasi PENUH vs STANDAR.
- **Ada insentif terbalik kecil:** tidur lebih singkat memperbesar penyebut sehingga cakupan makin sulit naik; hari cakupan tertinggi justru hari tidur 2,28 jam dengan pakai 19,47 jam — bukan hari "paling lengkap" secara perilaku sehat, hanya hari paling lama terjaga sambil memakai jam.
- **Completeness malam tidak tercemar pola ini** dan memang seharusnya begitu: jam dipakai saat tidur, hasilnya LENGKAP 60/62 (96,8%); 2 hari KOSONG adalah hari tanpa record tidur sama sekali (termasuk 2026-10-01, `sleep_seconds` null).
- **Strain tidak memperlakukan ketiadaan malam sebagai defisit/istirahat/nol secara langsung**: koordinat hanya memakai beban aktivitas tercatat + z-score malam (tidur/HRV/stres). Tidak ada imputasi dari jam non-wear malam ke strain. Risiko tidak langsungnya ada di hulu: `stress_avg` dan baseline stres dihitung Garmin dari periode terukur; audit ini tidak menemukan kode yang mengisi jam non-wear sebagai stres 0 atau istirahat — ketiadaan dibiarkan absen, dan `baselines.py` membuang hari PARSIAL dari jendela. Perlakuan ini **sudah valid**.
- **Hari parsial masuk rata-rata dengan bobot sama — tergantung konsumennya.** (a) Baseline/`derived_daily`: **tidak** — PARSIAL disaring keluar, ini benar. (b) ACWR: **ya, secara implisit** — hari tanpa aktivitas tercatat selalu beban 0,0 dan ikut penyebut hari kalender, termasuk 11 hari PARSIAL yang cakupan datanya tipis; bila pada hari PARSIAL user beraktivitas tanpa jam, ACWR membaca "istirahat" padahal datanya yang hilang (T-09). (c) Agregat mean mingguan tipe F05 (di luar modul cakupan, dicatat karena satu rumpun hitung): mean dihitung atas nilai yang hadir saja, tiap hari berbobot sama tanpa saringan kelengkapan — pada jendela stres 7 hari terakhir mean 26 vs median 27 (n=7), selisih kecil pada data ini, tetapi prinsipnya berbeda dari mesin baseline yang robust dan tersaring.
- **Proksi pembanding completeness bias tetapi ditangani dengan benar.** Selisih median proksi 1 terhadap proksi utama = **+0,87 jam**, proksi 2 = **+1,15 jam** — keduanya sistematis lebih tinggi dari `measurableAwake`. Kode tidak menelan selisih ini sebagai kesalahan: penanda dinilai relatif terhadap offset median pribadi 28 hari (D14). Ini contoh penanganan bias yang **sudah valid** dan dipertahankan.

---

## 5. Sleep Debt Lama — Temuan Tertulis (tanpa usulan perubahan kode pada ronde ini)

Status quo yang tercatat persis:

- Definisi lama (`strain_recovery.py`, D39): defisit **satu malam** tanggal target terhadap target tetap **7,0 jam**; absen data → 0,0. Nilai terbit 2026-12-01: tidur 4,45 jam → **2,5 jam**. Distribusi 62 hari: median 2,36 jam, mean 2,46 jam, maksimum 5,61 jam; hanya 5 hari bernilai 0 (3 hari tidur ≥7 jam + 2 hari data tidur null yang dipetakan ke 0,0); **0 dari 62 hari** mencapai 8 jam dan hanya 3 dari 62 mencapai 7 jam (rata-rata tidur 4,49 jam, median 4,62 jam).
- Definisi F03 (`wave1_features.py`, D61-G): **saldo kumulatif dengan peluruhan lambat** — saldo × 0,5^(1/14) tiap hari, ditambah defisit terhadap kebutuhan config **8 jam**, dikurangi surplus (lantai 0). Saldo akhir 2026-12-01: **66,85 jam**; defisit semalamnya terhadap 8 jam adalah 3,55 jam.
- Perbedaan keduanya bukan sekadar angka: beda target (7,0 vs 8,0), beda horizon (1 malam vs riwayat penuh sejak 2026-10-01), beda semantik (defisit semalam vs saldo model ekuilibrium atas defisit kronis ±3,5 jam/hari).
- Risiko dua definisi (dicatat, tidak dieksekusi ronde ini karena builder lain sedang mengeksekusi keputusan UI terkait segmen ini): (1) tiga angka "hutang tidur" dapat tampil bersamaan untuk malam yang sama — 2,5 jam (lama), 3,55 jam (defisit semalam F03), 66,85 jam (saldo F03) — tanpa label pembeda yang tegas, pembaca/AI chat dapat mencampurnya; (2) ambang sub-diagnosa SLEEP_DEBT_DOMINANT (≥1,5 jam, definisi lama) hampir selalu terpenuhi pada user ini (debt lama >0 pada 57/62 hari), sehingga cabang NEURAL_DRAG praktis selalu berlabel utang tidur — terbukti: 3 dari 3 hari NEURAL_DRAG final ber-sub-diagnosa SLEEP_DEBT_DOMINANT, SYMPATHETIC_STRESS_DOMINANT tidak pernah terbit pada 15 hari valid; (3) pemetaan data absen → 0,0 pada definisi lama menyatakan "tidak ada defisit" pada 2 hari yang datanya justru tidak ada.

---

## 6. Kasus Tepi

- **Hari tanpa aktivitas:** 34/62 hari beban 0,0 — diperlakukan sebagai nol sejati pada ACWR dan `trimp_48h_z` (lihat T-09 untuk batas kejujurannya). Pada `sports_summary`, 7 hari terakhir hanya 1 sesi (46 menit) — narasi nol-sesi punya cabang khusus yang jujur ("tidak ada sesi … beban di titik terendah"), tidak mengarang.
- **Null:** `daily` — `sleep_seconds` null 2 hari, `hrv_last_night` null 2 hari, `respirasi_tidur` null 2 hari; `stress_avg`, `resting_hr`, `steps` tidak pernah null. Strain: hari dengan `sleep_z`/`stress_z` null menjadi tidak valid (jujur); `hrv_z` null punya jalur bobot cadangan yang terdokumentasi. Completeness: `sleep_seconds` null dihitung `jam_tidur = 0` untuk aritmetika jam bangun (penyebut menjadi 24 jam penuh) sementara status malamnya tetap KOSONG dari uji kehadiran — aritmetika dan status tidak sepenuhnya konsisten pada kasus ini (T-10).
- **Outlier HR & batas 200:** config `hrOutlierBatas = 200`, tetapi `strain_recovery.activity_load` **tidak menerapkan batas itu sama sekali** — tidak ada clamp/buang untuk HR di atas 200. Pada data ini risikonya belum terwujud: `max_hr` aktivitas maksimum 193, `avg_hr` maksimum 165, `max_hr` harian maksimum 179; tidak ada satu pun bacaan >200. Temuan ini laten, bukan aktif (T-06).
- **Mean vs median:** dua filosofi hidup berdampingan — baseline memakai median+MAD (robust), sedangkan `trimp_48h_z` memakai mean+SD populasi atas distribusi yang sangat miring (beban harian median 0, maksimum 207,7): satu hari beban ekstrem menggeser mean dan SD sekaligus, menekan z hari-hari sesudahnya. F05 memakai mean polos. Inkonsistensi ini belum terbukti merusak pada data 62 hari, tetapi merupakan utang desain yang tercatat (T-11).

---

## 7. Daftar Temuan

### T-01 — Kelas PENUH tidak pernah tercapai: ambang cakupan 0,90 tidak kompatibel dengan pola pakai nyata user
- Keparahan: **Tinggi**
- Bukti angka: PENUH 0/62 hari; cakupan maksimum 0,896 (2026-10-03, pakai 19,47 jam, tidur 2,28 jam); median cakupan 0,607. Dengan tidur rata-rata 4,49 jam, PENUH menuntut ±17,6 jam pakai terukur dari ±19,5 jam bangun, padahal ground truth user melepas jam ±4–5 jam setiap malam.
- Dampak ke insight tampil: diferensiasi kelas tertinggi mati; label "STANDAR" menampung 82,3% hari sehingga kata "standar" kehilangan makna diskriminatif, dan setiap konsumen yang suatu hari mensyaratkan PENUH akan kelaparan data. Saat ini dampak tertahan karena baseline menerima STANDAR.
- Alternatif perbaikan (rumus persis): pisahkan penyebut dari jam non-wear yang terkonfirmasi polanya — `cakupan_bangun_adj = jam_pakai_bangun / (jam_bangun − jam_nonwear_pola)`, dengan `jam_nonwear_pola` = median celah malam terukur per user dari `hr_series` blok Malam 17:30–22:30 (data sudah ada di tabel `hr_series`/`bb_series` milik Ambient Strain), atau turunkan ambang PENUH ke persentil terkalibrasi user (mis. cakupan ≥ 0,80 menampung maksimum nyata 0,896 dengan ruang wajar). Data dibutuhkan: celah non-wear malam — **tersedia** (hr_series), tidak perlu data baru.
- Kelayakan: **BISA SEKARANG**

### T-02 — ACWR coupled sah, tetapi fallback 1,0 menyamar sebagai pengukuran dan metode tidak dilabeli
- Keparahan: **Tinggi**
- Bukti angka: 11/62 hari (17,7%, 2026-10-01 s.d. 2026-10-11) bernilai tepat 1,0 karena fallback `hari berbeban kronis < 7`; kesebelasnya jatuh di zona 0,8–1,3 sehingga pangsa zona "seimbang" terkatrol dari 45,1% (tanpa fallback) menjadi 54,8%. Blok snapshot menerbitkan `acwr` tanpa penanda fallback maupun label coupled.
- Dampak ke insight tampil: narasi AI olahraga pada hari fallback akan menyatakan ritme "terjaga seimbang" dari konstanta, bukan dari data; pembaca tidak tahu ACWR ini coupled sehingga tidak dapat dibandingkan dengan angka uncoupled dari sumber lain.
- Alternatif perbaikan (rumus persis): pertahankan rumus coupled §1.1; terbitkan `acwrFallback: true/false` dan `acwrMetode: "coupled-rolling"` di blok; narasi memakai cabang keempat bila fallback ("data beban belum cukup untuk membaca ACWR"). Data dibutuhkan: tidak ada — flag sudah dapat diturunkan dari kondisi fallback yang ada di kode.
- Kelayakan: **BISA SEKARANG**

### T-03 — Volatilitas ACWR pada atlet jarang: zona >1,3 menempati 39,2% hari non-fallback
- Keparahan: **Tinggi**
- Bukti angka: beban harian median 0,0; 34/62 hari tanpa beban; ACWR non-fallback maksimum 2,694 dan 20/51 hari (39,2%) di zona >1,3. Dengan pembagi hari kalender, satu-dua sesi pada minggu sepi melawan kronis yang encer menghasilkan lonjakan rasio yang besar tanpa perubahan risiko yang sebanding.
- Dampak ke insight tampil: kalimat "waspadai akumulasi kelelahan" akan sering terbit pada pola latihan rekreasional yang normal-berselang; risiko kelelahan alarm (peringatan terlalu sering → diabaikan), persis risiko Goodhart yang diperingatkan P07/P09.
- Alternatif perbaikan (rumus persis): terbitkan ACWR selalu bersama konteks kepadatan — `hariBerbebanAkut` (jumlah hari berbeban pada jendela akut) dan `hariBerbebanKronis`; narasi zona >1,3 hanya memakai nada waspada bila `hariBerbebanAkut ≥ 3`, selainnya nada netral-kontekstual. Pilihan yang lebih kuat bila disetujui: ACWR-EWMA (P08 menunjukkan EWMA mengungguli rata-rata bergulir pada data sRPE; di sini basisnya tetap beban durasi×HR) — `EWMA_akut` λ=2/(7+1), `EWMA_kronis` λ=2/(28+1), ACWR = rasio keduanya. Data dibutuhkan: tidak ada — beban harian sudah ada.
- Kelayakan: **BISA SEKARANG**

### T-04 — Beban = durasi × fraksi HR linear: bukan TRIMP, mengabaikan non-linearitas intensitas dan beban Garmin
- Keparahan: **Sedang**
- Bukti angka: rumus §1.1 menimbang menit pada 85% hrMaks sama dengan 0,85× menit pada 100% secara linear per menit; tidak ada komponen eksponensial/kuadrat. `activityTrainingLoad` Garmin tidak tersedia sebagai kolom di tabel `activities` (hanya di payload raw), sehingga alternatif beban vendor belum dapat dihitung dari tabel `daily`/`activities` saja.
- Dampak ke insight tampil: sesi tenis panjang ber-HR sedang (14 dari 31 aktivitas adalah `tennis_v2`) dapat mendominasi beban dibanding sesi lari singkat intens — arah bias yang masuk akal untuk menjelaskan sebagian lonjakan T-03, tetapi tidak dapat dibuktikan per sesi dari agregat yang diterbitkan.
- Alternatif perbaikan (rumus persis): TRIMP Banister dari data yang **sudah tersedia** per aktivitas — `TRIMP = durasi_menit × ((avg_hr − resting_hr)/(hrMaks − resting_hr)) × 0,64 × exp(1,92 × fraksi_cadangan_HR)` (koefisien pria), dengan `resting_hr` harian dari `daily`. Atau, bila training load Garmin ingin dipakai, perluas skema `activities` dengan kolom training load dari payload raw yang sudah tersimpan. Opsi pertama tidak butuh data baru.
- Kelayakan: **BISA SEKARANG** (TRIMP dari kolom yang ada) / perluasan skema untuk beban Garmin = keputusan terpisah

### T-05 — Hysteresis OR menghapus kuadran dan memindahkan label melawan koordinat dominan
- Keparahan: **Tinggi**
- Bukti angka: hysteresis membalik 2 dari 15 hari valid (13,3%). 2026-11-24: mentah MECHANICAL_FATIGUE (x=0,697, y=0,511) menjadi PRIMED hanya karena `|y−0,5|=0,011 < 0,04`, padahal x berada jauh di wilayah lelah mekanis. 2026-11-27: mentah NEURAL_DRAG (x=0,162, y=0,474) menjadi PRIMED. Hasil akhir: MECHANICAL_FATIGUE 1 → 0 pada seluruh jendela valid; pola IDEAL_SUPERCOMPENSATION (yang mensyaratkan urutan PRIMED→MECHANICAL_FATIGUE→PRIMED) menjadi hampir mustahil terbit karena mata rantai tengahnya dihapus oleh mekanisme yang sama.
- Dampak ke insight tampil: label kesiapan dapat menyatakan "Primed/Kesiapan optimal" pada hari yang koordinat bebannya jelas tinggi; sub-diagnosa ikut berbalik dari PERIPHERAL_LOAD menjadi OPTIMAL_READINESS — resep AI berbalik arah ("lampu hijau sesi kunci" menggantikan "pilih mobilitas ringan").
- Alternatif perbaikan (rumus persis): ganti kondisi OR menjadi jarak ke sumbu terdekat dengan syarat kedua sumbu tidak jauh — wariskan kuadran hanya bila `min(|x−0,5|,|y−0,5|) < 0,04` **DAN** `max(|x−0,5|,|y−0,5|) < 0,15`; selainnya pakai kuadran mentah. Pada 2026-11-24: max = 0,197 → tidak diwariskan (tetap MECHANICAL_FATIGUE); pada titik yang sungguh dekat pusat kedua sumbu, hysteresis tetap bekerja. Data dibutuhkan: tidak ada.
- Kelayakan: **BISA SEKARANG**

### T-06 — Batas outlier HR 200 ada di config tetapi tidak ditegakkan di jalur strain
- Keparahan: **Sedang** (laten — belum terwujud pada data)
- Bukti angka: `hrOutlierBatas = 200` di config; `activity_load` tidak membandingkannya. Data saat ini bersih: maksimum `max_hr` aktivitas 193, `avg_hr` 165, `max_hr` harian 179; 0 bacaan >200 dari 31 aktivitas.
- Dampak ke insight tampil: belum ada. Satu aktivitas masa depan dengan lonjakan sensor (mis. avg_hr terekam 220) akan menggelembungkan beban hari itu sebesar faktor HR-nya tanpa ada penjaga, dan ikut menggeser ACWR 28 hari.
- Alternatif perbaikan (rumus persis): di `activity_load`, jepit HR efektif — `hr_eff = min(hr_terpilih, hrOutlierBatas)` — atau lewati aktivitas dengan `avg_hr > hrOutlierBatas` ke penghitung terlewat yang sama dengan jalur tanpa-HR. Data dibutuhkan: tidak ada.
- Kelayakan: **BISA SEKARANG**

### T-07 — Dua definisi "hutang tidur" hidup berdampingan (TEMUAN TERTULIS — tanpa usulan perubahan kode ronde ini)
- Keparahan: **Tinggi** (sebagai risiko komunikasi/insight; eksekusi ditahan sesuai mandat ronde)
- Bukti angka: malam yang sama 2026-12-01 menghasilkan 2,5 jam (lama, target 7,0, semalam), 3,55 jam (defisit semalam F03, target 8,0), dan 66,85 jam (saldo F03). Ambang SLEEP_DEBT_DOMINANT 1,5 jam terpenuhi hampir selalu: debt lama >0 pada 57/62 hari; 3/3 hari NEURAL_DRAG final berlabel SLEEP_DEBT_DOMINANT; 2 hari tanpa data tidur dipetakan ke debt 0,0.
- Dampak ke insight tampil: risiko pencampuran angka antarblok oleh pembaca dan oleh konteks AI chat; cabang sub-diagnosa simpatis praktis tidak pernah terbit sehingga diferensiasi NEURAL_DRAG menyempit menjadi satu penyebab.
- Alternatif perbaikan: **tidak diusulkan pada ronde ini** (builder lain sedang mengeksekusi keputusan UI terkait segmen Sleep Debt lama). Yang dicatat sebagai kebutuhan minimal untuk ronde berikutnya: satu nama tampil per definisi yang tidak dapat tertukar, dan perlakuan eksplisit untuk data absen selain 0,0.
- Kelayakan: **SUDAH VALID sebagai status quo yang terdokumentasi untuk ronde ini** — risiko tercatat, keputusan menunggu ronde UI selesai

### T-08 — Penanganan bias proksi completeness sudah benar (pertahankan)
- Keparahan: **Rendah** (temuan positif)
- Bukti angka: offset median proksi 1 = +0,87 jam dan proksi 2 = +1,15 jam terhadap proksi utama bersifat sistematis; kode menilainya relatif terhadap offset pribadi 28 hari (D14) sehingga bias tetap tidak menjadi penanda palsu. Ambang + `rule_version` tersimpan per baris; kalibrasi hanya dari tanggal FINAL; hari berjalan terflag terpisah (2026-12-01 `berjalan=1`).
- Dampak ke insight tampil: penanda "proksi selisih" tidak meledak oleh bias alat yang konstan — perilaku yang benar.
- Alternatif perbaikan: tidak ada; pertahankan.
- Kelayakan: **SUDAH VALID**

### T-09 — ACWR membaca hari PARSIAL tanpa data sebagai istirahat sejati
- Keparahan: **Sedang**
- Bukti angka: 11 hari PARSIAL dan 34 hari beban 0,0 masuk penyebut hari kalender ACWR tanpa penanda tumpang-tindih di blok strain; blok hanya menerbitkan `aktivitasTanpaHrDilewati` (= 0), bukan jumlah hari yang kelengkapan siangnya rendah pada jendela kronis.
- Dampak ke insight tampil: ACWR rendah (seperti 0,161 pada hari target, dengan hanya 1 sesi pada 7 hari terakhir) dapat berarti "memang beristirahat" atau "aktivitas tidak tercatat"; narasi saat ini selalu memilih tafsir pertama.
- Alternatif perbaikan (rumus persis): hitung `hariParsialKronis` = jumlah tanggal pada jendela kronis 28 hari berstatus siang PARSIAL/KOSONG dari tabel `completeness`; terbitkan di `info` blok dan tambahkan frasa kehati-hatian pada narasi bila `hariParsialKronis ≥ 7`. Data dibutuhkan: tidak ada — status completeness per tanggal sudah tersimpan.
- Kelayakan: **BISA SEKARANG**

### T-10 — Aritmetika completeness memperlakukan tidur null sebagai 0 jam, bertabrakan dengan semantik statusnya sendiri
- Keparahan: **Sedang**
- Bukti angka: 2026-10-01 — `sleep_seconds` null; status malam KOSONG (benar, dari uji kehadiran), tetapi `jam_tidur` tersimpan 0,0 dan `jam_bangun` 24,0 sehingga cakupan dihitung terhadap hari bangun 24 jam penuh (3,65/24 = 0,152). Pola yang sama berlaku pada 2 hari tidur null.
- Dampak ke insight tampil: cakupan hari tanpa tidur terekam terlihat seperti hari dengan pemakaian sangat buruk, padahal yang terjadi adalah ketiadaan record — dua hal yang oleh aturan D.1 ingin dibedakan.
- Alternatif perbaikan (rumus persis): bila `sleep_seconds IS NULL`, terbitkan `jam_tidur/jam_bangun/cakupan_bangun = NULL` dan kelas siang diturunkan dari `jam_pakai` saja terhadap ambang jam (STANDAR/PARSIAL/KOSONG), tanpa komponen cakupan; PENUH tidak dapat diklaim tanpa penyebut. Data dibutuhkan: tidak ada.
- Kelayakan: **BISA SEKARANG**

### T-11 — `trimp_48h_z` memakai statistik non-robust pada distribusi beban yang sangat miring; clamp x jenuh pada 26,7% hari valid
- Keparahan: **Sedang**
- Bukti angka: mean/SD populasi atas jumlah bergulir 48 jam; beban harian median 0,0 vs maksimum 207,7. Koordinat x menyentuh lantai clamp 0,08 pada 4 dari 15 hari valid (26,7%) — pada hari-hari itu x tidak lagi membedakan seberapa rendah beban sebenarnya (ACWR 0,161 dan 0,642 sama-sama dapat berakhir di lantai yang sama setelah kombinasi clamp z). Nilai z masukan juga terpotong keras: HRV z 2026-11-25 = −4,67 dijepit ke −2,5 pada hitungan y.
- Dampak ke insight tampil: peta kuadran kehilangan resolusi tepat pada wilayah yang paling sering ditempati user (beban rendah); perbedaan kesiapan antarhari sepi lebih banyak ditentukan y daripada x.
- Alternatif perbaikan (rumus persis): samakan filosofi dengan mesin baseline — z robust untuk jumlah 48 jam: `z = (S48 − median28(S48)) / (MAD28(S48) × 1,4826)`, dengan perlakuan SD robust 0 yang sama seperti `baselines.posisi_dan_z`. Data dibutuhkan: tidak ada — seri beban harian yang sama.
- Kelayakan: **BISA SEKARANG**

### T-12 — Cakupan historis label kesiapan hanya 15 dari 62 hari tanpa penanda keterbatasan di blok
- Keparahan: **Sedang**
- Bukti angka: `derived_daily` hanya berisi 15 tanggal (2026-11-17 s.d. 2026-12-01) karena penulisan baseline bergulir 14 target; 47/62 hari (75,8%) tidak akan pernah memiliki titik kuadran dari data tersimpan saat ini. Blok strain menerbitkan 7 hari tanpa menyatakan bahwa riwayat label sebelum 2026-11-17 tidak ada.
- Dampak ke insight tampil: pertanyaan tren label kesiapan "bulan ini/tahun ini" tidak dapat dijawab dari blok ini; tanpa penanda cakupan, ketiadaan itu mudah terbaca sebagai "tidak ada kejadian" alih-alih "tidak dihitung".
- Alternatif perbaikan (rumus persis): terbitkan `cakupanLabel: {dari, sampai, nHariValid}` di blok dari `derived_daily` (MIN/MAX/COUNT DISTINCT date); perhitungan mundur (backfill baseline historis) adalah keputusan pipeline terpisah karena mengubah `derived_daily`. Data dibutuhkan: tidak ada untuk penandanya.
- Kelayakan: **BISA SEKARANG** (penanda cakupan) — backfill historis = keputusan terpisah

### T-13 — `sports_summary`: total durasi, zona HR, dan konsumsi ACWR sudah konsisten (pertahankan)
- Keparahan: **Rendah** (temuan positif)
- Bukti angka: total menit = jumlah menit per aktivitas yang dibulatkan (konsistensi total vs per cabang terdokumentasi dan terverifikasi dari kode); zona HR berbobot durasi antar-sampel dengan sisa-terbesar berjumlah tepat 100; sampel HR ≤0 dibuang; ACWR dikonsumsi dari satu-satunya sumber definisi (§1.4) sehingga tidak ada definisi ganda. Narasi nol-sesi punya cabang jujur tersendiri.
- Dampak ke insight tampil: angka olahraga 7 hari dapat ditelusur balik ke baris aktivitas tanpa rekonsiliasi manual.
- Alternatif perbaikan: tidak ada; pertahankan. Satu catatan kecil non-temuan: zona HR memakai % hrMaks polos (bukan % cadangan HR) — konvensi yang sah dan konsisten dengan zona pada config, cukup dilabeli apa adanya.
- Kelayakan: **SUDAH VALID**

---

## 8. Rekomendasi Peran (format MSG-GBG)

### 8.1 Dari peran Data-Ingestion

```
ID: MSG-GBG-AUDITSTRAIN-DI-01
DARI: Data-Ingestion (agen audit)
KE: Orchestrator
JENIS: RECOMMENDATION
TOPIK: Kelengkapan siang, fallback ACWR, dan penanda cakupan data
BUKTI: PENUH 0/62 hari dengan cakupan maks 0,896 vs ambang 0,90 (T-01);
  11/62 hari ACWR adalah fallback konstan 1,0 tanpa penanda di blok (T-02);
  derived_daily hanya mencakup 15/62 tanggal sehingga label kesiapan
  historis tidak ada untuk 47 hari (T-12); 2 hari tidur null dihitung
  jam_tidur 0,0 pada aritmetika completeness (T-10).
TINDAK LANJUT: (1) Keputusan ambang/cakupan terkoreksi pola pakai untuk
  PENUH memakai celah non-wear malam dari hr_series yang sudah terkumpul
  (BISA SEKARANG, tanpa data baru). (2) Setujui penerbitan flag
  acwrFallback + cakupanLabel di blok snapshot pada ronde pipeline
  berikutnya. (3) PERTAHANKAN: penilaian status dari kehadiran field
  (D20), penanda proksi relatif-offset (D14), flag berjalan, dan
  penyimpanan thresholds_json + rule_version per baris — keempatnya
  terverifikasi benar pada data nyata.
BATAS TANGGAPAN: siklus audit berikutnya
```

### 8.2 Dari peran Computation

```
ID: MSG-GBG-AUDITSTRAIN-CO-01
DARI: Computation (agen audit)
KE: Orchestrator
JENIS: RECOMMENDATION
TOPIK: ACWR coupled dipertahankan; perbaiki hysteresis, konteks ACWR, dan statistik 48 jam
BUKTI: ACWR terbukti coupled dari kode (akut subset kronis); hitung ulang
  uncoupled-21 pada 14 hari terakhir berselisih median 0,044 (maks 0,068)
  dan mengubah zona narasi hanya pada 3/14 hari perbatasan, tidak pada
  hari target (0,161 vs 0,125, sama-sama <0,8) — sedangkan uncoupled 62
  hari meledak ke maks 15,247 (T-02/T-03, Bagian 3). Hysteresis OR
  membalik 2/15 label termasuk MECHANICAL_FATIGUE x=0,697 menjadi PRIMED
  dan menghapus satu-satunya MECHANICAL_FATIGUE di jendela valid (T-05).
  Zona >1,3 menempati 39,2% hari non-fallback pada beban median 0 (T-03).
  Batas outlier HR 200 tidak ditegakkan di activity_load (T-06, laten).
TINDAK LANJUT: (1) PERTAHANKAN metode coupled + basis beban saat ini
  sampai keputusan TRIMP (T-04) diambil; labeli metode di tampilan.
  (2) Prioritaskan perbaikan hysteresis (syarat dua sumbu, T-05) dan
  konteks kepadatan narasi ACWR (T-03) pada ronde kode berikutnya.
  (3) T-07 (dua definisi hutang tidur) SENGAJA tidak membawa usulan
  kode pada ronde ini sesuai mandat — menunggu ronde UI terkait selesai,
  lalu dibawa sebagai DECISION_NEEDED tersendiri.
BATAS TANGGAPAN: siklus audit berikutnya
```

---

## Lampiran — Reproduksibilitas

- Skrip: `docs/research/analysis_strain.py` — read-only (`sqlite3.connect('file:history.db?mode=ro', uri=True)`), mengimpor `strain_recovery.compute_acwr`, `daily_loads`, `day_point`, `apply_hysteresis`, `sub_diagnosis`, `trajectory_pattern`, dan `wave1_features.hutang_tidur_saldo` persis dari kode produksi; fungsi lawan `acwr_uncoupled`/`acwr_uncoupled_28` didefinisikan di skrip dan terdokumentasi di Bagian 3.
- Satu jebakan reproduksi yang ditemukan dan diperbaiki saat audit: `apply_hysteresis` memutasi dict titik, sehingga label mentah harus disalin dalam (`dict(p)`) sebelum pemanggilan — tanpa itu perbandingan mentah-vs-final selalu tampak nol, menutupi Temuan T-05.
- Berkas ini adalah satu-satunya keluaran tertulis audit peran ini selain skrip di atas; tidak ada berkas lain yang diubah.
