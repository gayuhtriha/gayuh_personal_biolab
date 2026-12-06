# Uji Bayangan SI-66 — TabPFN v2 (model fondasi tabel untuk data kecil)

```
MSG rujukan: registri SI-66 (docs/learning/IMPROVEMENT_PROPOSALS.md) +
dokumen riset §2.14 (docs/research/RISET_PERKEMBANGAN_AI_KOMPETITOR_2026-12-04.md)
DARI: Computation (agen perhitungan) + AI Engineer & Insight (agen
      penemu pola & wawasan)
KE: Muse (agen induk, koordinator akhir)
JENIS: laporan hasil uji bayangan (tahap LANGSUNG perintah user
       2026-12-04 11:38 WIB)
SIFAT: bayangan saja — tidak masuk gerbang resmi, tidak terbit,
       snapshot tidak diterbitkan ulang, tidak ada modul pipeline
       yang diubah, kalibrasi beku & config tidak disentuh.
```

**Tanggal:** 2026-12-04 · **Wilayah:** salinan `~/workspace/garmin_base_graph/` (produksi tidak disentuh).

> Catatan baca: setiap kode/istilah teknis disertai arti awamnya pada penyebutan pertama. MAE = galat mutlak rata-rata (rata-rata selisih mutlak antara tebakan model dan nilai sebenarnya; makin kecil makin baik). LOO = validasi tinggalkan-satu-keluar (setiap hari ditebak oleh model yang dilatih dari semua hari lain, jadi tidak ada hari yang "mencontek" dirinya sendiri). EBM = model kaca aditif (Explainable Boosting Machine, model yang bentuk hubungannya bisa dibaca manusia) yang sudah diuji proyek pada SI-46.

---

## 1. Ringkasan vonis

**TabPFN v2 GUGUR pada uji bayangan ini** — vonis dihitung kode dari angka mentah menurut kriteria yang ditulis di kode `tabpfn_bayangan.py` SEBELUM model dijalankan (disiplin yang sama yang menggugurkan MOMENT-small pada SI-47 dengan angka 0,4968 < ambang 0,50 tanpa pembulatan):

- TabPFN hanya **menang 1 dari 4 tugas** (syarat: menang ≥ 3 dari 4).
- **Runtime** (total waktu jalan) suite LOO **1.463,8 detik (±24,4 menit)** melewati batas yang dinyatakan sebelum jalan, **1.200 detik (20 menit)**.

Kedua kaki kriteria gagal sendiri-sendiri; vonis gugur tidak bergantung pada salah satu saja. Ini hasil yang sah menurut aturan proyek: model yang tidak mengalahkan pembanding tidak dipakai. Tahap pakai/tampil apa pun memang selalu PERLU KEPUTUSAN user — dengan vonis ini, tidak ada yang perlu diajukan.

## 2. Bukti lisensi (gerbang langkah pertama — LULUS)

Diverifikasi 2026-12-04 dari tiga sumber primer, kode dan bobot dicatat terpisah:

| Komponen | Lisensi | Sumber primer |
|---|---|---|
| Kode `tabpfn` | **Apache License 2.0** (lisensi terbuka baku: boleh dipakai, termasuk riset privat) | Berkas `LICENSE` repositori GitHub `PriorLabs/TabPFN` (teks penuh Apache 2.0); dikonfirmasi bagian License di halaman PyPI `tabpfn` |
| Bobot TabPFN **v2** — klasifikasi | **Prior Labs License v1.1 (Mei 2025)** = Apache 2.0 + Pasal 10 | Berkas `LICENSE.txt` repo Hugging Face `Prior-Labs/TabPFN-v2-clf` + kartu modelnya ("License: Prior Labs License (Apache 2.0 with additional attribution requirement)") |
| Bobot TabPFN **v2** — regresi | **Prior Labs License v1.1**, teks identik | Berkas `LICENSE.txt` repo Hugging Face `Prior-Labs/TabPFN-v2-reg` |

Isi Pasal 10 yang menentukan: kewajiban atribusi "Built with PriorLabs-TabPFN" hanya berlaku saat **distribusi/publikasi**; teksnya menegaskan *"internal benchmarking and testing without external communication shall not qualify as distribution"* (pengujian internal tanpa komunikasi eksternal bukan distribusi, tidak wajib atribusi). Tidak ada larangan non-komersial maupun larangan riset pada bobot v2. **Kesimpulan: lisensi MENGIZINKAN pemakaian riset privat internal ini**, sehingga pemasangan dilanjutkan.

Catatan pagar yang ditegakkan: bobot versi lebih baru (TabPFN 2.5/3/3.5) berlisensi **non-komersial terpisah** dan versi barunya juga memakai alur masuk/terima-lisensi — keduanya **tidak dipakai**. Yang dipasang adalah paket `tabpfn==2.2.1` (seri terakhir yang bobot bakunya adalah v2), terisolasi di venv (lingkungan Python terpisah) `~/workspace/tools/tabpfn-venv` dengan PyTorch CPU saja; bobot v2 (71 MB) terunduh sekali ke cache lokal mesin dan inferensi berjalan luring sesudahnya. Data user tidak keluar mesin (pola jembatan venv proyek: data masuk sebagai JSON lewat berkas sementara, hasil keluar sebagai JSON).

## 3. Rancangan uji (kriteria dibekukan sebelum jalan)

Empat tugas **deskriptif hari-yang-sama** (fitur dan target dari baris hari yang sama; peramalan hari esok dan label diagnosis dilarang oleh pagar SI-66):

- **REG-1 (regresi):** fitur tidur persis pasangan 1 SI-46 — durasi tidur (jam), skor tidur, HRV (variabilitas detak jantung) malam itu → `bb_max` (Body Battery tertinggi hari itu).
- **REG-2 (regresi):** fitur beban persis pasangan 2 SI-46 — menit intensitas, kalori aktif, langkah → `hrv_last_night` (HRV malam yang tercatat pada baris hari yang sama). *Catatan konstruksi jujur:* SI-46 memasangkan fitur beban hari D dengan HRV malam **berikutnya** (baris D+1); di sini pasangan digeser ke baris yang sama karena pagar SI-66 melarang peramalan hari esok. Peubahnya sama, konstruksi pasangannya beda — angka REG-2 di sini tidak dapat dibandingkan baris-per-baris dengan angka pasangan 2 SI-46.
- **CLS-1 (klasifikasi):** label zona Kesiapan yang dihitung kode proyek (`kesiapan.py`: Hijau untuk skor 67–100, Kuning 34–66, Merah 0–33) ditebak dari 9 fitur harian mentah hari yang sama. Ini **uji kesepakatan atas label terhitung**, bukan penemuan pola. *Catatan kebocoran fungsional (dinyatakan apa adanya):* label zona adalah fungsi deterministik dari sebagian fitur itu sendiri (HRV, detak istirahat, durasi tidur, beban) lewat baseline bergulir — kesepakatan tinggi memang diharapkan secara konstruksi; yang diuji hanyalah apakah model fondasi dapat meniru fungsi terhitung itu dari fitur mentah.
- **CLS-2 (klasifikasi):** pita skor tidur dari fitur **non-tidur** (stres rata-rata, langkah, menit intensitas, detak istirahat). Tidak ada pita skor tidur di kode proyek, jadi pita dinyatakan di kode sebelum jalan: skor ≥ 80 "tinggi", 60–79 "sedang", < 60 "rendah" (pita Garmin excellent 90–100 + good 80–89 digabung menjadi "tinggi" agar kelas tidak terlalu langka).

Pembanding pada lipatan LOO yang **identik** untuk semua model: EBM regresor/klasifikasi (jembatan `ebm-venv` yang ada; penyusutan persis SI-46), regresi ridge (regresi linier teratur) / regresi logistik (klasifikasi) dari scikit-learn dengan penskalaan fitur di dalam lipatan, serta prediktor median global (regresi) / kelas mayoritas (klasifikasi). TabPFN memakai parameter baku paket (`n_estimators=8`, biji acak tetap 0), CPU.

**Kriteria LAYAK (ditulis di kode sebelum jalan):** per tugas TabPFN "menang" bila MAE-nya ≤ MAE pembanding terbaik (regresi) atau akurasinya ≥ akurasi pembanding terbaik (klasifikasi); LAYAK keseluruhan hanya bila menang ≥ 3 dari 4 tugas **dan** runtime total suite LOO ≤ 1.200 detik.

Data: tabel `daily` di `history.db` salinan, 65 baris (2026-10-01 s.d. 2026-12-04). n efektif per tugas adalah jumlah baris lengkap sesudah baris tak lengkap dibuang (kasus lengkap), dinyatakan per tugas di tabel hasil.

## 4. Hasil per tugas (angka LOO mentah)

### REG-1 — tidur → Body Battery tertinggi · n = 63 (2026-10-02 s.d. 2026-12-04)

| Model | MAE (poin Body Battery) |
|---|---|
| **EBM (model kaca)** | **9,31** |
| TabPFN v2 | 12,34 |
| Ridge | 12,78 |
| Median global | 17,26 |

TabPFN **kalah** — bahkan dari ridge sederhana ia hanya sedikit lebih baik, dan jauh di belakang EBM. (Acuan SI-46 pada data s.d. 2026-12-03, n=62: EBM 8,01 vs linier 13,58 — EBM memang kuat di pasangan ini; TabPFN tidak mendekatinya.)

### REG-2 — beban → HRV malam (baris sama) · n = 63 (2026-10-02 s.d. 2026-12-04)

| Model | MAE (ms) |
|---|---|
| **EBM (model kaca)** | **7,78** |
| Ridge | 9,60 |
| TabPFN v2 | 9,68 |
| Median global | 11,47 |

TabPFN **kalah** — paling lemah di antara model yang belajar (hanya mengalahkan prediktor median yang tidak belajar sama sekali).

### CLS-1 — zona Kesiapan dari fitur mentah · n = 49 (2026-10-17 s.d. 2026-12-04)

Distribusi label terhitung: Merah 15, Kuning 32, Hijau 2.

| Model | Akurasi |
|---|---|
| **TabPFN v2** | **0,9592** (47/49) |
| EBM klasifikasi | 0,9184 (45/49) |
| Regresi logistik | 0,8980 (44/49) |
| Kelas mayoritas (selalu "Kuning") | 0,6531 (32/49) |

TabPFN **menang** — satu-satunya kemenangannya. Ingat catatan kebocoran fungsional §3: label adalah fungsi deterministik dari sebagian fitur, jadi tugas ini memang yang paling "bisa ditebak" secara konstruksi; kemenangan di sini membuktikan TabPFN pandai meniru fungsi terhitung, bukan menemukan hubungan baru.

### CLS-2 — pita skor tidur dari fitur non-tidur · n = 63 (2026-10-02 s.d. 2026-12-04)

Distribusi label: rendah 51, sedang 11, tinggi 1.

| Model | Akurasi |
|---|---|
| **EBM klasifikasi** | **0,8254** (52/63) |
| TabPFN v2 | 0,8095 (51/63) |
| Kelas mayoritas (selalu "rendah") | 0,8095 (51/63) |
| Regresi logistik | 0,7778 (49/63) |

TabPFN **kalah** tipis dari EBM — dan angka jujurnya lebih tajam: akurasi TabPFN **persis sama** dengan strategi tidak-belajar "selalu tebak kelas mayoritas". Pada tugas ini TabPFN tidak memberi nilai tambah apa pun di atas tebakan kelas terbanyak.

### Rekap vonis

| Tugas | TabPFN | Pembanding terbaik | Menang? |
|---|---|---|---|
| REG-1 | MAE 12,34 | EBM 9,31 | Tidak |
| REG-2 | MAE 9,68 | EBM 7,78 | Tidak |
| CLS-1 | Akurasi 0,9592 | EBM 0,9184 | **Ya** |
| CLS-2 | Akurasi 0,8095 | EBM 0,8254 | Tidak |
| **Total** | | | **1 dari 4 (syarat ≥ 3)** |

## 5. Runtime

Satu jalan utuh penuh modul (definisi runtime pada kriteria: jumlah waktu dinding kedua proses venv, termasuk muat pustaka):

| Proses | Waktu |
|---|---|
| Proses TabPFN (4 tugas × LOO penuh + pembanding sklearn) | 1.315,8 detik |
| Proses EBM (4 tugas × LOO penuh) | 148,0 detik |
| **Total suite** | **1.463,8 detik (±24,4 menit) — MELEWATI batas 1.200 detik** |

Mesin uji: CPU terbatas bersama (1,5 CPU berbagi), RAM mesin ±8 GB. TabPFN di CPU memang berat untuk pemakaian berulang: ±3–6 detik per lipatan pada n ±60. Sebagai pembanding kecepatan, seluruh LOO EBM untuk 4 tugas selesai dalam 148 detik — ±9 kali lebih cepat dari proses TabPFN.

*Catatan reproduksi:* suite dijalankan utuh dua kali dan sekali lagi per tugas untuk verifikasi; ketiga eksekusi memberi angka metrik **identik pada 4 angka desimal** (semua model deterministik dengan biji acak tetap), jadi tabel di §4 adalah angka yang terverifikasi berulang, bukan satu jalan yang kebetulan. Jalan-jalan verifikasi berjalan di bawah beban paralel berat dari program lain sehingga waktunya tidak dipakai sebagai ukuran runtime; ukuran runtime resmi adalah jalan utuh pertama di atas.

## 6. Keterbatasan (dinyatakan apa adanya)

1. **Satu orang, 65 hari.** Semua angka adalah kesepakatan luar-sampel LOO pada data satu user; tidak ada klaim generalisasi ke orang lain atau ke rezim data lain.
2. **Kelas sangat timpang.** CLS-1 hanya punya 2 hari "Hijau" dan CLS-2 hanya 1 hari "tinggi" — akurasi pada kelas langka praktis tidak teruji; akurasi keseluruhan didominasi kelas mayoritas. Ini keterbatasan data, bukan disembunyikan: distribusi label dicantumkan penuh di §4.
3. **CLS-1 bersifat meniru, bukan menemukan.** Karena kebocoran fungsional yang dinyatakan, kemenangan CLS-1 tidak boleh dibaca sebagai bukti kemampuan pola TabPFN pada tugas yang labelnya bukan fungsi dari fiturnya — justru pada dua tugas regresi dan CLS-2 (label bukan fungsi langsung fitur) TabPFN kalah semua.
4. **REG-2 berbeda konstruksi dari SI-46** (baris sama vs malam berikutnya) — lihat §3; perbandingan lintas-uji untuk pasangan ini hanya sah pada tingkat peubah, bukan angka.
5. **Parameter baku paket.** TabPFN dijalankan apa adanya (parameter baku `tabpfn==2.2.1`); penalaan (tuning) tidak dilakukan karena uji bayangan menilai model sebagaimana diterbitkan, dan penalaan pada n=63 berisiko menyesuaikan diri ke kebisingan. Kemungkinan TabPFN tertala mengalahkan EBM tidak diuji dan tidak diklaim sebaliknya.
6. **Runtime bergantung beban mesin.** Batas 20 menit gagal pada mesin proyek saat ini; di mesin yang lebih longgar angkanya bisa berbeda — tetapi kriteria diukur pada mesin proyek, sesuai disiplin proyek (kriteria dinyatakan sebelum jalan, hasil dicatat apa adanya).
7. **Catatan eksekusi sandbox:** penulisan berkas substrat oleh proses latar pada lingkungan eksekusi agen ronde ini tidak bertahan ke cakram (artefak lingkungan, teramati berulang); substrat `docs/learning/TABPFN_BAYANGAN.json` ditulis oleh pelaksana dari keluaran cetak modul sendiri dengan skema yang sama persis, dan modul dapat dijalankan ulang kapan pun untuk mereproduksinya (semua biji acak tetap).

## 7. Kesimpulan & rekomendasi pemilik

- **Vonis: GUGUR.** TabPFN v2 tidak LAYAK menurut kriteria pra-registrasi SI-66: menang 1/4 tugas (syarat ≥3) dan runtime 1.463,8 detik > batas 1.200 detik.
- **Yang justru terkonfirmasi kuat: EBM.** Model kaca proyek adalah pembanding terbaik pada 3 dari 4 tugas (kedua regresi + CLS-2) dengan runtime ±9× lebih cepat — posisi SI-46 (EBM layak dipertimbangkan untuk pasangan tidur→Body Battery) tidak digeser oleh model fondasi ini.
- **Rekomendasi:** SI-66 ditutup sebagai **DITOLAK pada tahap bayangan** (keputusan pencatatan pusat adalah wewenang koordinator/user); tidak ada tahap pakai yang diajukan. Penilaian ulang hanya masuk akal bila (a) data harian jauh lebih panjang, atau (b) ada versi TabPFN yang terbukti jauh lebih cepat di CPU pada uji serupa — keduanya peristiwa masa depan, bukan pekerjaan sekarang.
- Berkas ronde ini: `tabpfn_bayangan.py` (modul uji, kriteria terbeku di dalamnya), `docs/learning/TABPFN_BAYANGAN.json` (substrat bayangan), dokumen ini, dan venv terisolasi `~/workspace/tools/tabpfn-venv/` (paket `tabpfn==2.2.1` + PyTorch CPU; bobot v2 di cache lokal `~/.cache/tabpfn/`). Tidak ada berkas lain yang diubah; registri pusat (DECISIONS/CHANGELOG/IMPROVEMENT_PROPOSALS/RUN_LOG/INDEKS_PESAN) tidak disentuh sesuai pagar — pencatatan pusat oleh koordinator.
