# PESAN AGEN — D189-G Bagian 2 + Bagian 3a (Computation)

```text
PESAN AGEN | ID: MSG-GBG-20261206-001 | REF: D189-G (DECISIONS.md) + Entri 133-G (CHANGELOG.md)
DARI: computation (agen perhitungan — pemilik mesin laporan report_engine, snapshot, config_store, dan modul Python)
KE: orchestrator (koordinator pelaksana ronde D189-G)
JENIS: SOLUTION_OFFER
TOPIK: d189g-bagian2-pembeda-visual-peta-tidur + bagian3a-modul-peta-panas-detak-skema-v10
PRIORITAS: normal
ISI: Bagian 2 SELESAI: isi kotak hari pada tabel "Peta tidur sebulan" di PDF
  Laporan Sebulan dirombak — tanggal kecil abu-abu di pojok kiri atas (+ label
  bulan pada hari pertama & setiap tanggal 1), lama tidur besar tebal gelap di
  tengah-bawah WAJIB satuan "j", kalimat penjelas baru; render-proof
  sebelum/sesudah terlampir sebagai jalur berkas. Bagian 3a SELESAI: modul
  resmi peta_panas_detak.py (254 baris, series.db baca-saja mode=ro) menjadi
  kebenaran tunggal peta panas detak per jam — heatmap PDF Laporan Sebulan
  kini memanggil modul yang sama (hitung duplikat di report_engine dihapus),
  blok snapshot petaPanasDetakJam diterbitkan lewat build_snapshot, dan
  schemaVersion Python naik 9 -> 10 (daftar-izin ketat 62 kunci) di
  schema_contract.py; snapshot uji v10 di lokasi scratch lulus validasi
  penuh (0 pelanggaran, mode auto & full). Tes hermetik 90 -> 91 (H71 baru),
  suite penuh 91 PASS / 0 FAIL exit 0.
BUKTI: bukti render di ~/workspace/d189_scratch/ (sebelum/ + sesudah/:
  PDF + teks pdftotext + PNG halaman 2 & 4); snapshot uji v10 di
  ~/workspace/d189_scratch/snapshot_uji/snapshot_v10_uji.json; log hermetik
  ~/workspace/d189_scratch/hermetik_sebelum.log (90/0) &
  hermetik_sesudah.log (91/0 exit 0); keluaran modul atas data nyata di
  ~/workspace/d189_scratch/modul_nyata.txt.
TINDAK LANJUT: (1) Verification Gate: tes pengunci Bagian 2 di
  tests_report.py (teks hasil render terbukti bisa diekstrak & memuat
  satuan "j" + label bulan — siap dikunci) + penyelarasan kontrak Bagian
  3b di luar sisi Python. (2) Frontend QA: bangun kartu dari bentuk blok
  final persis di Bagian 3 di bawah. (3) Orchestrator: sinkron resmi 1x
  (Bagian 4) menerbitkan snapshot v10 + PDF baru; TIDAK ada sinkron yang
  dijalankan bagian ini. (4) Penutup: daftarkan berkas baru
  peta_panas_detak.py + berkas pesan ini ke manifes (deploy_tools.py
  TIDAK disentuh bagian ini).
BATAS TANGGAPAN: siklus kerja berikutnya koordinator (penutupan D189-G)
```

## 0. Rantai delegasi (siapa penanggung jawab, siapa pelaksana, siapa mendelegasikan)

- **Penanggung jawab: Computation** (agen perhitungan — pemilik mesin laporan/snapshot/modul Python).
- **Pelaksana: saya, pelaksana teknis di bawah piagam Computation** (agents/computation.md).
- **Didelegasikan oleh: koordinator pelaksana ronde D189-G**, atas mandat koordinator utama, atas keputusan user TRI D189-G (2026-12-06 10:16 WIB, DECISIONS.md).
- **Wilayah kerja: hanya salinan** `~/workspace/garmin_base_graph/` + folder bukti `~/workspace/d189_scratch/`. Produksi `~/workspace/garmin_base/` dan Space produksi TIDAK disentuh (bukti SHA di Bagian 6).

Arti istilah saat pertama disebut: **bpm** = denyut jantung per menit; **median / nilai tengah** = nilai tengah dari sekumpulan angka (tahan terhadap satu-dua nilai ekstrem); **schemaVersion** = nomor versi bentuk snapshot (daftar isi data yang dikirim pipeline ke aplikasi); **daftar-izin ketat** = daftar kunci tingkat atas yang sah di snapshot — kunci di luar daftar ditolak; **tes hermetik** = tes perilaku kode atas data fixture beku (tidak bergantung data hidup); **render-proof** = bukti hasil render PDF berupa ekstraksi teks + gambar halaman.

## 1. Temuan skema series.db (diperiksa, bukan ditebak)

- `series.db` memuat 4 tabel: `bb_series`, `hr_series`, `hr_unreadable`, `activity_series`. Yang dipakai modul: **`hr_series (date TEXT, epoch_ms INTEGER, bpm INTEGER, PRIMARY KEY (date, epoch_ms))`** — 34.924 baris, 67 tanggal (2026-10-01 s.d. 2026-12-06).
- Kolom `date` **terverifikasi selalu sama** dengan tanggal Asia/Jakarta dari `epoch_ms`-nya: 34.924/34.924 baris cocok (0 selisih). Jadi penyaringan jendela memakai kolom `date`, pengelompokan hari/jam memakai waktu lokal dari `epoch_ms` — keduanya konsisten.
- Tanggal terakhir 2026-12-06 hanya memuat 195 titik (hari berjalan, belum lengkap; hari penuh tetangganya ±450–640 titik). Karena itu lensa 30 hari memakai kaidah batas data proyek: hari lengkap terakhir = 2026-12-05.

## 2. Bagian 2 — pembeda visual tabel "Peta tidur sebulan" (PDF Laporan Sebulan)

### 2.1 Perubahan kode

| Berkas | Perubahan |
|---|---|
| `report_engine_bagian_10.py` (340 → 416 baris) | Kelas Flowable baru **`KalenderTidur`**: menggambar kalender vektor per sel — tanggal 7,5 pt Helvetica reguler warna abu-abu redup `#64748B` di pojok kiri-atas; label bulan (singkatan `BULAN_ID` yang sudah dipakai report_engine, mis. `Nov`/`Des`) pada kotak hari pertama kalender dan setiap tanggal 1; lama tidur 11 pt **Helvetica-Bold** warna gelap `#0F172A` di tengah-bawah sel, selalu berformat koma desimal Indonesia + satuan `j` (mis. `5,7 j`); `—` bila data tidur kosong; sel di luar rentang tanggal digambar putih kosong tanpa teks. Warna latar sel tetap dari `_sel_panas` (hijau/kuning/merah muda menurut kebutuhan tidur). |
| `report_engine_bagian_09.py` (600 → 572 baris) | `tabel_kalender_tidur(hari, kebutuhan)` kini membungkus `KalenderTidur` (badan Tabel lama diganti; tanda tangan fungsi tidak berubah). |
| `report_engine_bagian_06.py` (572 → 573 baris) | Kalimat penjelas di atas tabel diperbarui persis mandat: *"Satu kotak = satu hari. Angka kecil di pojok kiri atas adalah tanggal; angka tebal di tengah adalah lama tidur dalam jam. Hijau: …"* (penjelasan warna dipertahankan sesudahnya). |

### 2.2 Render-proof SEBELUM / SESUDAH (data yang sama: data sampai 2026-12-05, periode 6 Nov – 5 Des 2026)

Folder bukti: `~/workspace/d189_scratch/`

- SEBELUM (PDF #85 yang sudah terbit, `docs/laporan_contoh/Laporan_Bulanan_2026-12-06.pdf` disalin ke `sebelum/Laporan_Bulanan_SEBELUM.pdf`):
  - `sebelum/sebelum.txt` + `sebelum/sebelum_layout.txt` (pdftotext): sel terbaca dua baris sama-rata, mis. `6` / `5,7` — **tanpa** satuan `j`, **tanpa** label bulan.
  - `sebelum/sebelum_hlm2-2.png` (halaman 2, diperiksa visual oleh pelaksana): tanggal dan durasi sama-sama di tengah, ukuran & bobot sama — sekali lirik tidak terbedakan.
- SESUDAH (PDF dibangun mandiri ke scratch dengan kode baru, `--tanggal 2026-12-06`, TIDAK menimpa PDF terbit):
  - `sesudah/Laporan_Bulanan_2026-12-06.pdf` (6 halaman, 69.328 byte) + `sesudah/sesudah.txt`: ekstraksi memuat **30/30 sel aktif** berformat `X,X j` (termasuk contoh mandat `5,7 j`, `8,0 j`, `1,1 j`), label bulan `6 Nov` (hari pertama) dan `1 Des` (tanggal 1) terekstrak utuh dari wilayah kalender, kalimat penjelas baru hadir persis.
  - `sesudah/sesudah_hlm2-2.png` (diperiksa visual oleh pelaksana): tanggal kecil abu-abu di pojok kiri atas tiap sel; durasi besar tebal gelap di tengah-bawah + `j`; sel di luar rentang putih bersih; tidak ada teks bertumpuk.
  - `sesudah/sesudah_hlm4-4.png`: heatmap ritme hari (dari modul baru, lihat Bagian 3) tampil normal di halaman 4.
- Format lain tidak rusak: Mingguan terbangun 5 halaman (61.488 byte), Ringkasan Dokter 3 halaman (52.065 byte) — keduanya di folder `sesudah/` yang sama, data sampai 2026-12-05. Jumlah halaman Bulanan tetap 6 (rentang struktural D189-G 5–7).

## 3. Bagian 3a — modul kebenaran tunggal + snapshot + heatmap PDF

### 3.1 Modul `peta_panas_detak.py` (BARU, 254 baris ≤ 300)

- Membuka `series.db` **hanya** lewat koneksi baca-saja resmi: `sqlite3.connect("file:...?mode=ro", uri=True)`. Modul tidak menulis apa pun (dibuktikan tes H71: hash fixture tidak berubah).
- Menghitung matriks **7 hari (Senin–Minggu) × 24 jam (00–23)**: nilai tengah (median) bpm dibulatkan 1 desimal + jumlah sampel per slot, untuk dua lensa sekaligus. Seri pada slot tenang/aktif yang sama: slot lebih dulu dalam urutan Senin→Minggu, jam 00→23 yang dipertahankan (deterministik).
- `warna_panas(bpm)` menerjemahkan ambang resmi menjadi warna (biru muda → biru → merah); terbukti identik angka dengan skala lama report_engine pada titik uji 40/75/110.

### 3.2 Bentuk final blok snapshot `petaPanasDetakJam` (PERSIS — dasar kartu Frontend QA)

```json
{
  "petaPanasDetakJam": {
    "lensa30Hari": {
      "jendelaDari": "2026-11-06",
      "jendelaSampai": "2026-12-05",
      "medianBpm": [[56.0, 55.0, "…24 kolom…"], "…7 baris…"],
      "jumlahSampel": [[0, "…24 kolom int…"], "…7 baris…"],
      "ringkasan": {
        "totalTitik": 15264,
        "slotTenang": {"hari": "Selasa", "jam": 1, "medianBpm": 53.0},
        "slotAktif": {"hari": "Selasa", "jam": 20, "medianBpm": 121.5}
      }
    },
    "lensaSeluruhRiwayat": {
      "medianBpm": [["…7 x 24, num|null…"]],
      "jumlahSampel": [["…7 x 24, int…"]],
      "ringkasan": {
        "totalTitik": 34924,
        "slotTenang": {"hari": "Selasa", "jam": 1, "medianBpm": 55.0},
        "slotAktif": {"hari": "Minggu", "jam": 8, "medianBpm": 125.0}
      }
    },
    "ambangSkalaBpm": [40, 75, 110]
  }
}
```

Penyesuaian kecil dari bentuk mandat (didokumentasikan sesuai izin mandat): lensa30Hari membawa dua kunci tambahan `jendelaDari`/`jendelaSampai` (tanggal ISO jendela persis yang dihitung) agar kartu bisa memberi label jendela secara jujur; lensaSeluruhRiwayat tidak membawanya (jendelanya = seluruh rekaman). Semua kunci mandat hadir persis dengan nama & bentuk yang diminta: `medianBpm` 7×24 (`null` bila slot tanpa sampel), `jumlahSampel` 7×24 bilangan bulat, `ringkasan {totalTitik, slotTenang {hari, jam, medianBpm}, slotAktif {…}}` (slot bernilai `null` bila lensa kosong sama sekali), `hari` label Indonesia, `jam` 0–23, `ambangSkalaBpm` di tingkat blok.

### 3.3 Angka modul atas series.db NYATA (baca-saja, 2026-12-06)

| Lensa | Jendela | Total titik | Slot paling tenang | Slot paling aktif | Slot kosong |
|---|---|---|---|---|---|
| 30 hari | **2026-11-06 s.d. 2026-12-05** (30 hari lengkap terakhir; 2026-12-06 parsial dikeluarkan) | **15.264** | **Selasa jam 01 — 53,0 bpm** | **Selasa jam 20 — 121,5 bpm** | **6 dari 168** (wajar: jam-jam tanpa rekaman pada hari tertentu) |
| Seluruh riwayat | 2026-10-01 s.d. 2026-12-06 (semua rekaman) | **34.924** | **Selasa jam 01 — 55,0 bpm** | **Minggu jam 08 — 125,0 bpm** | **0 dari 168** |

- Verifikasi independen (kueri terpisah di luar modul): Selasa jam 20 jendela 30 hari = 96 titik, median 121,5 ✓; Minggu jam 08 seluruh riwayat = 227 titik, median 125 ✓.
- Keluaran mentah modul tersimpan di `~/workspace/d189_scratch/modul_nyata.txt`.

### 3.4 Skema v10 sisi Python + pembangunan snapshot

| Berkas | Perubahan |
|---|---|
| `schema_contract_bagian_01.py` (554 → 564) | Dokstring kontrak schemaVersion 10; mode `full` kini == 10. |
| `schema_contract_bagian_02.py` (383 → 463) | `SCHEMA_VERSION_TERKINI = 10`; `petaPanasDetakJam` masuk daftar-izin (total **62 kunci**); validator blok baru: wajib pada v10, matriks 7×24 diperiksa tipe per sel, `ambangSkalaBpm` wajib persis `[40, 75, 110]`, slot ringkasan diperiksa (label hari Indonesia, jam 0–23). |
| `schema_contract_bagian_06.py` (499 → 500) | Komentar hitungan daftar-izin 61 → 62 kunci. |
| `schema_contract_bagian_07.py` (32 → 34) | `validate_snapshot`: mode auto menerima versi 10; mode full = 10. |
| `build_snapshot_bagian_05.py` (334 → 336) | `"schemaVersion": 9` → **10** pada templat snapshot + komentar D189-G. |
| `build_snapshot_bagian_06.py` (512 → 526) | Blok `petaPanasDetakJam` diterbitkan di `_bantuan_main_03` sesudah blok `perangkat`, dari `peta_panas_detak.bangun_blok(GARMIN_HOME / "series.db")`, gagal-lunak berlabel WARN seperti blok lain. |

Bukti snapshot uji (dibangun ke scratch, BUKAN menimpa snapshot #85): snapshot v9 hidup + blok modul + schemaVersion 10 → **62 kunci**, tersimpan di `~/workspace/d189_scratch/snapshot_uji/snapshot_v10_uji.json`; `validate_snapshot` mode **auto = 0 pelanggaran**, mode **full = 0 pelanggaran**; kunci asing tambahan ditolak daftar-izin; snapshot v9 asli tetap lulus auto (0 pelanggaran — transisi aman).

### 3.5 Heatmap PDF Laporan Sebulan dari modul yang sama

- **Keadaan yang ditemukan (apa adanya):** report_engine **sudah punya** heatmap detak per jam — fungsi `peta_ritme_hari` di `report_engine_bagian_03.py` menghitung matriksnya sendiri dari `hr_series` (hitung duplikat terhadap kebutuhan modul), dirender `tabel_peta_panas` di halaman Bulanan.
- **Perubahan (`report_engine_bagian_03.py`, 568 → 563 baris):** badan hitung duplikat `peta_ritme_hari` **dihapus** dan diganti panggilan `peta_panas_detak.matriks_dari_koneksi(con, tanggal_data)` (inti hitung yang sama persis dengan blok snapshot; batas tampil lama dipertahankan: bagian hanya dirender bila ≥ 500 titik, dan matriks dibatasi sampai batas data laporan). `_warna_panas` kini mendelegasikan ke `peta_panas_detak.warna_panas` (ambang resmi 40/75/110; hasil warna terbukti identik dengan skala lama). Teks legenda di PDF sudah menyebut 40/75/110 secara eksplisit — tidak berubah.
- Bukti: PDF sesudah (Bagian 2.2) memuat heatmap di halaman 4 dengan keterangan **34.729 titik** = 34.924 total − 195 titik hari berjalan 2026-12-06 (di luar batas data 2026-12-05) ✓ konsisten dengan modul.

### 3.6 Tes hermetik modul (Bagian 3a-d)

- Tes baru **H71** di `tests_hermetik_bagian_09.py` (506 → 594 baris): fixture `series.db` deterministik di sandbox (7 titik bertanggal diketahui) — mengunci bentuk 7×24 kedua lensa, jendela 30 hari (2026-11-06..2026-12-05), median + jumlah sampel hitung tangan (Selasa jam 01 = 60,0/n3; jam 20 = 125,0/n2), slot tenang/aktif kedua lensa, 166/168 slot kosong lensa 30 hari, kemurnian baca (hash fixture tetap + `mode=ro` di sumber), dan kontrak v10 (blok sah diterima, blok hilang pada v10 ditolak, kunci asing ditolak, `SCHEMA_VERSION_TERKINI == 10`, daftar-izin 62 kunci). 13/13 sub-cek lulus.
- **Jumlah tes hermetik: sebelum 90 → sesudah 91.** Suite penuh sesudah perubahan: **91 PASS / 0 FAIL, exit 0** (log `~/workspace/d189_scratch/hermetik_sesudah.log`; log sebelum `hermetik_sebelum.log` 90/0 exit 0).

## 4. Daftar berkas baru / berubah (untuk pendaftaran manifes oleh penutup)

| Berkas | Status | Baris sebelum → sesudah |
|---|---|---|
| `peta_panas_detak.py` | **BARU** | — → **254** (batas modul baru ≤ 300 ✓) |
| `docs/PESAN_D189G_BAGIAN23A_COMPUTATION.md` | **BARU** (berkas ini) | — |
| `report_engine_bagian_03.py` | berubah | 568 → 563 |
| `report_engine_bagian_06.py` | berubah | 572 → 573 |
| `report_engine_bagian_09.py` | berubah | 600 → 572 |
| `report_engine_bagian_10.py` | berubah | 340 → 416 |
| `schema_contract_bagian_01.py` | berubah | 554 → 564 |
| `schema_contract_bagian_02.py` | berubah | 383 → 463 |
| `schema_contract_bagian_06.py` | berubah | 499 → 500 |
| `schema_contract_bagian_07.py` | berubah | 32 → 34 |
| `build_snapshot_bagian_05.py` | berubah | 334 → 336 |
| `build_snapshot_bagian_06.py` | berubah | 512 → 526 |
| `tests_hermetik_bagian_09.py` | berubah | 506 → 594 |

Semua berkas Python ≤ 600 baris ✓. `deploy_tools.py` TIDAK disentuh (milik Verification Gate) — penutup mendaftarkan `peta_panas_detak.py` + berkas pesan ini ke manifes. Berkas bukti di luar pipeline: seluruh isi `~/workspace/d189_scratch/` (bukan untuk manifes).

## 5. Yang TIDAK dikerjakan bagian ini (sesuai batas mandat)

- Sinkron resmi: **tidak dijalankan** (jatah Orchestrator Bagian 4, tepat 1× sesudah semua kode selesai). Snapshot terbit v10 akan lahir dari sinkron itu.
- Tes pengunci Bagian 2 di `tests_report.py`: jatah Verification Gate — teks hasil render terbukti dapat diekstrak dan memuat satuan `j` + label bulan (Bagian 2.2), siap dikunci. Catatan jujur: suite `tests_report.py` TIDAK dijalankan bagian ini (keadaan terakhir yang diketahui 34/35 karena R24 pin halaman — pemberesannya jatah Bagian 1a Verification Gate).
- Penyelarasan kontrak Bagian 3b di luar Python (graph.yaml, piagam, shared contracts, AG87, probe, snapshotFileShape) dan kartu Bagian 3c: jatah agen lain.

## 6. Isolasi — pernyataan tidak tersentuh (SHA-256 diukur di akhir pekerjaan bagian ini)

- Salinan `snapshot.json` (snapshot #85): **588a29af4928eab7350019e6c8ba91d2026499cf2ac34bb587404669854e5e01 — TIDAK BERUBAH** (snapshot uji v10 dibangun di scratch; tidak ada penimpaan).
- Salinan `config.json`: **1179c0e5b6512f53cfa9e659c818045e0bbb3c578f3c571df19ae5a9946c51b8 — TIDAK BERUBAH**, config_version 12 (v12).
- Produksi `~/workspace/garmin_base/`: snapshot.json **51d9331b…**, history.db **d875fc99…**, config.json **b9f71ac9…** — **ketiganya identik dengan baseline awal ronde Entri 133-G; produksi tidak disentuh sama sekali.**

## 7. Pencatatan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d189g-bagian23a-computation-20261206`, pesan MSG-GBG-20261206-001) diikuti regenerasi turunan (`all` + `indeks-pesan`) sesuai prosedur proyek.
