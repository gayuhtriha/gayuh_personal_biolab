# Audit Total Modul Beban di Luar Olahraga (Ambient Strain v2) — 2026-12-03

Pemicu: perintah user 2026-12-03 00:53 WIB sesudah tangkapan layar kartu
bertanggal 3 Des 2026: ringkasan menyatakan "Tidak diketahui — Belum ada data
untuk tanggal ini", tetapi kisi mingguan di bawahnya terisi warna dan sel
terpilih "Sel • Siang" menampilkan "Berat — Nilai beban 28,6 — Teramati 180
dari 180 menit". User meminta audit semua sistem + riset ulang fungsi ini
sampai menjadi modul yang fungsional. Keputusan tercatat: D130-G / Entri 64-G;
registri Lapis S E-20.

## 1. Akar kontradiksi — terbukti dengan angka

Reproduksi terkendali memakai kode pra-perbaikan pada basis data live dengan
syarat persis sinkron #57 (target 2026-12-03, asof 2026-12-03 00:19):

| Elemen blok | Menilai | Bunyi |
|---|---|---|
| `ringkasanTarget` | **3 Des** | tidak_diketahui — "Belum ada data untuk tanggal ini." |
| Sel-sel 3 Des | **3 Des** | `future` — "Belum berjalan" |
| `defaultCell` | **1 Des Sore** | beban 33,9 — berat |
| Sel yang tampil terpilih di Space | **1 Des Siang** | beban **28,6**, teramati **180/180 menit**, berat |
| `aiInsight` | campuran | "hari ini belum bisa dinilai… Belum ada data" + "Bagian terberat minggu ini: Sel Sore" + "Belum ada data malam" |

Fakta yang memastikan:

1. **Nilai 28,6 / 180 menit milik Selasa 1 Des 2026 (Siang)** — bukan 25 Nov
   (tidak ada di minggu itu) dan bukan 2 Des (Siang 2 Des = 16,3, ringan).
   Terverifikasi dari sel snapshot #57 dan hitungan ulang live.
2. **Kolom "Rab" yang terisi warna adalah 2 Des, dan memang berdata penuh**
   (Pagi 274 + Siang 180 + Sore 210 = 664 menit teramati). 3 Des adalah hari
   **Kamis** — kolom "Kam" pada tangkapan layar justru kosong. Kisi yang
   dirender adalah minggu kalender Senin 30 Nov – Minggu 6 Des 2026 (minggu
   yang memuat target 3 Des). Jadi datanya benar; yang rusak adalah
   **pelabelan dan fokus**: kepala kolom hanya memuat nama hari tanpa
   tanggal, tanggal kartu (3 Des) tidak berjangkar ke kolom mana pun, dan
   panel rincian membuka hari ketiga yang berbeda lagi.
3. **Satu tanggal, dua vonis di dalam blok yang sama**: sel 3 Des berkata
   "Belum berjalan" (`future`, karena aturan lama: tanggal == target dan
   akhir blok > asof) sementara ringkasan untuk tanggal yang sama berkata
   "Tidak diketahui — Belum ada data". Aturan `future` lama berbasis
   *target*, bukan berbasis *waktu blok terhadap asof*.
4. **`defaultCell` dirancang sebagai "sel terberat minggu ini"** — secara
   konstruksi selalu berpotensi menunjuk hari lain daripada yang dinilai
   ringkasan. Lebih jauh, sel yang benar-benar tampil terpilih di Space
   (Sel Siang) bahkan **tidak sama** dengan `defaultCell` pipeline
   (Sel Sore): kontrak seleksi bawaan putus di kedua ujung.
5. **Penyebab strukturalnya**: `build_snapshot.py` selalu memanggil
   `analyze_calendar_week(target = tanggal run)`. Pada run dini hari,
   tanggal run rutin belum mempunyai baris `daily` (Garmin belum
   menerbitkan ringkasannya — dibuktikan C03 untuk 3 Des), sehingga
   ringkasan menilai tanggal kosong pada setiap run semacam itu, sementara
   kisi menampilkan minggu berjalan yang sebagian berdata. Ini bukan
   kejadian sekali: ia terjadi pada *setiap* run sebelum tanggal berjalan
   terbit.

## 2. Audit jalur data ujung ke ujung

- **Ingest seri detak**: sesudah D124-G menyimpan per tanggal, hari berjalan
  didahulukan, rentang dijepit ke baris daily pertama. Terverifikasi:
  `hr_series` memuat 63/63 tanggal daily (33.269 sampel, 1 Okt–2 Des) dan
  `hr_unreadable` memuat tanda pada 63/63 tanggal (228 tanda). Tidak ada
  tanggal daily yang kehilangan seri pada data saat ini.
- **Titik lemah yang ditemukan (dijaga sekarang)**: tanggal yang masuk
  `daily` tetapi tanpa satu pun baris seri akan terbaca "kosong total" oleh
  perhitungan dan **dituduh kemungkinan_tidak_dipakai di semua blok** —
  ketiadaan data disamakan dengan jam dilepas. Saat ini tidak terjadi
  (cakupan 63/63), tetapi satu kegagalan ingest parsial akan
  mengaktifkannya. Penjaga bukti ditambahkan (lihat §5).
- **Tepi awal riwayat (kasus nyata)**: seri detak sepanjang masa mulai
  **1 Okt 2026 pukul 18:34** (langkah hari itu 248). Kode lama menuduh
  Pagi/Siang/Sore 1 Okt sebagai `kemungkinan_tidak_dipakai` — padahal
  sebelum 18:34 catatan memang **belum ada**, bukan jam dilepas. Ditangani
  penjaga tepi awal (§5).
- **Eksklusi olahraga**: rentang eksklusi dikunci pada tanggal mulai
  aktivitas; terverifikasi 0 aktivitas menyeberang tengah malam pada 63
  hari, jadi batas ini tidak berdampak pada data nyata (dicatat sebagai
  batas laten, bukan cacat aktif).
- **Bentuk blok → render Space**: sel membawa `date` lengkap, tetapi
  kepala kolom Space hanya memakai `weekdayLabel`; `defaultCell` lama
  hanya membawa `{weekday, block}` sehingga Space harus menebak tanggalnya.
  Perbaikan sisi Space dirinci di brief terpisah
  (docs/BRIEF_PERBAIKAN_SPACE_AMBIENT_2026-12-03.md).

## 3. Riset ulang algoritma + pengukuran terhadap ground truth

Literatur yang diperiksa ulang di sumber primer:

- **Choi et al. 2011/2012** (Med Sci Sports Exerc; PMC3184184/PMC3443532):
  non-wear akselerometer = ≥90 menit berurutan tanpa sinyal, dengan
  toleransi artefak ≤2 menit yang diapit 30 menit kosong. Aturan proyek
  (celah kosong terpanjang ≥120 menit **dan** cakupan ≤0,20 **dan** nol
  tanda "jam menyala tapi tak terbaca") adalah terjemahan domain detak
  yang **lebih ketat** dari Choi — arah yang benar untuk klaim yang tampil
  ke user.
- **Troiano/NHANES 2008**: jendela 60 menit — lebih longgar dari aturan
  proyek; tidak diadopsi.
- **van Hees/GGIR**: deteksi non-wear dari simpangan baku/rentang
  akselerasi mentah per jendela 60 menit — **tidak bisa dipindahkan** ke
  data Garmin agregat (proyek tidak menerima akselerasi mentah). Untuk
  wearable PPG konsumen, pendekatan yang diakui literatur adalah model
  kehadiran/ketidakhadiran sinyal — persis pendekatan proyek: sampel detak
  valid + sampel null sebagai bukti "alat menyala".
- **Konvensi hari valid** (Migueles et al. 2017: ≥10 jam pakai/hari untuk
  protokol 24 jam): jendela penilaian proyek hanya 06:00–17:30 (11,5 jam)
  dengan syarat cakupan ringkasan ≥0,5 (≈5¾ jam teramati) — proporsional
  untuk jendela kerja, dinyatakan sebagai pilihan desain, bukan klaim
  setara protokol 24 jam.

Pengukuran pada 63 hari nyata (Senin–Jumat = hari kerja; ground truth user:
jam dipakai siang saat kerja + saat tidur, biasanya dilepas malam selepas
kerja s.d. menjelang tidur):

| Ukuran | Sebelum perbaikan | Sesudah perbaikan |
|---|---|---|
| Blok utama hari kerja (135) yang dinilai terpakai (ringan/sedang/berat) | 132 | 132 |
| Blok utama hari kerja yang **dituduh tidak dipakai** | **3** (semua 1 Okt) | **0** |
| Blok utama hari kerja tanpa vonis | 0 | 3 (1 Okt — kini jujur "tidak diketahui": catatan belum mulai) |
| Klaim tidak dipakai blok utama yang tersisa | 8 | 5 — **semuanya Sabtu/Minggu** |
| Malam dinyatakan kemungkinan_tidak_dipakai | 15 | 15 (tak satu pun terbantahkan bukti silang) |
| Malam teramati (≥50% jendela) | 11 | 11 |
| Malam tanpa vonis (tidak_diketahui) | 37 | 37 |

Kesimpulan algoritma: **metode dan ambang tidak diubah** — tidak ada bukti
yang mengharuskan; yang salah bukan rumus pakai/tidak, melainkan (a) dua
keadaan tepi di mana "belum ada catatan" diperlakukan sebagai "jam
dilepas", dan (b) kontrak tanggal pada blok keluaran. Baseline warna tetap
per-bagian-hari dari seluruh riwayat bercakupan cukup (keputusan D69-G;
mengubahnya ke baseline per kelompok hari hanya menggeser warna
ringan/sedang/berat, tidak menyentuh vonis pakai — tidak ada bukti
keuntungan, tidak diadopsi).

Catatan jujur tentang malam: 37 dari 63 malam tanpa vonis. Itu harga dari
aturan ketat anti-tuduhan: malam yang jamnya dipakai sebagian (mis. sampai
±19:30 lalu dilepas) tidak memenuhi syarat klaim. Teks keterangan malam
sudah menyatakan pola biasanya secara hedged; mempertahankan kejujuran ini
lebih penting daripada menaikkan jumlah vonis.

## 4. Korelasi antar-data penyokong — diuji, semua ditolak sebagai masukan

Menyambung RISET_ALTERNATIF_AMBIENT_2026-12-03.md (seri stres intrahari
tidak tersedia; langkah intrahari tanpa seri resmi), ronde ini menguji
tiga sinyal yang benar-benar tersimpan terhadap 15 malam + 8 blok yang
dinyatakan tidak dipakai:

- **Langkah harian**: berkorelasi r = −0,129 dengan cakupan Siang (n=63) —
  tidak ada hubungan. Langkah bersifat harian, tidak bisa melokalisasi
  blok: hari dengan blok Siang/Sore dituduh tidak dipakai bisa berlangkah
  tinggi karena olahraga pagi tercatat (15 Nov: 13.154 langkah dari lari
  pagi 07:13). **Ditolak** sebagai penyokong/pelemah blok.
- **Jendela tidur (dailySleep/sleep_start_local)**: `sleep_start_local`
  kosong pada hampir semua malam yang diuji, dan tidur mulai sesudah
  jendela malam berakhir — tidak bisa membuktikan apa pun tentang
  17:30–22:30. **Ditolak** (ia hanya menyokong fakta terpisah bahwa jam
  dipakai saat tidur, di luar jendela malam).
- **Peristiwa Body Battery (bb_series)**: pada jendela malam
  malam-malam non-wear hanya ada 0–1 titik (kemungkinan titik tepi) —
  terlalu jarang untuk membantah atau menguatkan. **Ditolak**, konsisten
  dengan riset alternatif.
- **Satu-satunya sinyal penyokong yang sah sudah terpakai**: tanda
  `hr_unreadable` (jam menyala, detak tak terbaca) menggugurkan klaim
  tidak dipakai — dipertahankan sebagai veto.

## 5. Perbaikan yang diterapkan (pipeline)

Semua di `ambient_strain_v2.py` (+ validasi aditif di
`schema_contract.py`); tidak ada ambang/kalibrasi yang berubah:

1. **Kontrak tanggal dinilai** di `analyze_calendar_week`: ringkasan,
   keterangan malam, dan sel bawaan menilai satu tanggal yang sama —
   tanggal target bila berdata, selain itu hari terakhir berdata dalam
   minggu yang sama. Field aditif: `ringkasanTarget.targetDiminta`,
   `digeserKarena` (`target_belum_berdata`/null), `catatanTarget`
   (kalimat awam menyebut kedua tanggal), `defaultCell.date`.
   `ringkasanTarget.date` dan `malam.date` kini selalu tanggal yang
   dinilai.
2. **Sel bawaan berjangkar tanggal dinilai**: blok paling menonjol pada
   tanggal dinilai; mundur ke tanggal berdata lebih awal dalam minggu
   yang sama hanya bila tanggal dinilai tak punya blok terukur. Aturan
   "sel terberat minggu" dihapus.
3. **Aturan `future` berbasis asof**: sel "Belum berjalan" hanya bila
   bloknya belum mulai pada saat penilaian. Hari lampau tanpa catatan =
   `tidak_diketahui`, tidak pernah berwarna.
4. **Teks malam sadar-tanggal**: "Malam ini" hanya bila tanggal dinilai
   adalah tanggal berjalan; selain itu "Malam {Hari} ({tanggal})".
   Penjaga D127-G untuk malam hari berjalan kini menunjuk tanggal
   dinilai.
5. **`aiInsight` selaras**: kalimat pertama menyebut tanggal target yang
   belum berdata + tanggal yang dinilai bila bergeser; tanpa pergeseran,
   perilaku lama dipertahankan (termasuk sebutan tanggal bila target
   bukan hari berjalan).
6. **Penjaga bukti di `hitung_semua`**: (a) tanggal tanpa satu pun baris
   seri detak → semua blok tidak_diketahui; (b) tanggal pertama simpanan:
   klaim tidak dipakai pada blok yang mulai sebelum sampel pertama
   tersimpan diturunkan menjadi tidak_diketahui (memperbaiki 1 Okt).

Lapisan insight lain diperiksa: `insight_engine.py`, `chat_context.py`,
`kartu_harian.py`, `brief_malam.py` **tidak memuat blok ambient sama
sekali** (konteks chat tidak membawa Beban di luar olahraga), jadi tidak
ada klaim lintas-permukaan yang bisa bertentangan; satu-satunya permukaan
naratif modul adalah `aiInsight` blok itu sendiri — kini diperbaiki di
sumbernya. Angka pemeriksa `cek_angka.py` membaca snapshot, sehingga
klaim angka AI atas blok ini tetap bisa diverifikasi terhadap blok baru.

## 6. Tes

- Baru: **T110** (keselarasan tanggal dinilai + pergeseran terbuka + hari
  tanpa data tidak berwarna, fixture), **T111** (penjaga bukti: tepi awal
  riwayat + tanggal tanpa seri + kontrol malam normal, fixture),
  **T112** (invarian blok pada DB live — skenario tangkapan layar).
- Regresi: T59–T64 + T109 tetap PASS; validator kontrak lulus untuk
  snapshot #57 apa adanya maupun blok baru hasil perbaikan (0 pelanggaran).
- Suite penuh sesudah perbaikan: lihat Entri CHANGELOG ronde ini untuk
  hitungan akhirnya (dibandingkan keadaan sebelum: 142 tes = 139 PASS /
  1 FAIL jujur C03 / 2 WARN).

## 7. Yang sengaja TIDAK diubah

- Ambang klasifikasi (cakupan 0,5/0,20; celah 120 menit; z 0,5/1,5) dan
  kalibrasi beku proyek — tidak ada bukti untuk mengubahnya.
- Status jujur 3 Des yang memang belum berdata: tidak dipaksa hijau;
  yang diperbaiki adalah ketidakkonsistenan tampilannya.
- Produksi: tidak disentuh sama sekali.
