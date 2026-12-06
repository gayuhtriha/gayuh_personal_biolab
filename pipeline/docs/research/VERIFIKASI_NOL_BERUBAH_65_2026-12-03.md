# Verifikasi Data: Kenapa Sinkron #65 Melaporkan 0 Berubah

Pertanyaan user 2026-12-03 20:10 WIB atas sinkron manualnya (#65, mulai 20:02:11 WIB, selesai 20:06 WIB, gerbang LULUS, 0 baru / 0 berubah, durasi 3 mnt 42 dtk).
**Penanggung jawab: Data Ingestion (pemilik provenans & isi ambilan data). Pelaksana: koordinator pelaksana di bawah piagamnya. Koordinator akhir: Muse agen induk.**
Sifat ronde: baca & uji saja — tidak ada data/kode yang diubah.

## Vonis singkat

**0 berubah adalah hasil yang benar.** Pada run 20:02 itu Garmin menyerahkan isi yang persis sama dengan yang sudah tersimpan dari #64 untuk seluruh 96 record (64 tanggal harian + 32 aktivitas), jadi tidak ada satu pun record yang isinya berubah — termasuk hari ini (3 Des), yang terbukti MASUK himpunan ambilan #65. Batas data detak hari ini juga tidak bergerak: Garmin tetap hanya menyerahkan sampel sampai **14:58**, sama seperti pada #64.

## Bukti per butir

### 1. Ambilan #65 untuk hari ini (3 Des): tidak ada sampel sesudah 14:58

- Indeks simpanan mentah (`raw/index.jsonl`): endpoint `dailyHeartRate` tanggal 2026-12-03 diambil run #65 pada 20:03:10, 20:04:07, dan 20:04:23 WIB. Berkas isi yang kembali **persis berkas yang sama** dengan yang diterima run #64 (15:45:51, 15:46:38, 15:46:52) — simpanan mentah beralamat-isi, jadi hash yang sama berarti byte yang sama: `bf230e62c4c2…` dan `755bc8c6685e…`, masing-masing 7.854 byte.
- Isi payload itu: 390 titik seri, **388 bernilai** (2 kosong), sampel pertama 01:28 (73 bpm), sampel terakhir **14:58:00 WIB → 55 bpm** — identik dengan ambilan #64 (388 sampel, terakhir 14:58).
- Seri tersimpan di basis data (`hr_series`, 2026-12-03): 388 baris, terakhir 14:58:00 → 55 bpm. Sama persis.
- **Kesimpulan: Garmin tidak menyerahkan sampel detak apa pun sesudah 14:58 pada run 20:02 ini.** Jumlah sampel hari ini pada #65 = 388, sama dengan #64.

### 2. Semantik penghitung "berubah" + identitas isi

- Mekanisme (kode `sync.py`, `state_hashes` + `diff_states`): sebelum dan sesudah run, setiap baris tabel `daily` (semua kolom) dan setiap baris `activities` di-hash SHA-256 atas isinya. Sebuah record dihitung **berubah hanya bila hash isinya sesudah run berbeda dari sebelumnya**; baru = kunci belum ada; sama = hash identik.
- Run #65 (sync_log id 65 + sync_status.json): baru 0, berubah 0, sama **96** = 64 tanggal harian + 32 aktivitas — seluruhnya hash-identik.
- Hari ini TIDAK terlewat dari ambilan: indeks mentah menunjukkan run #65 mengambil untuk 2026-12-03 antara lain `dailyHeartRate` (3×), ringkasan harian usersummary (hash isi `b77cb03fde…`, sama dengan #64), HRV harian (`b3595fdccc…` / `9a72fa8050…`, sama dengan #64), tidur harian (`f577b637f8…`, sama dengan #64), dan ringkasan multi-hari sampai 2026-12-03 (`1273915033…`, `ccd57c50d9…`, sama dengan #64). Serahan yang menaungi hari ini byte-identik dengan serahan #64, jadi hash record tersimpan memang tidak mungkin berubah.
- **0 berubah adalah konsekuensi isi yang identik, bukan tanggal yang terlewat.**

### 3. Keadaan muat #65: tanda terima cocok, jeda ±4,5 detik

- Terbitan #65: snapshot 308.039 byte, SHA-256 `27b252cb34ef8d224d579d01e054e9f1af970ceb0ae3b714af18115c9bd9df9b`, selesai 20:06:01.436 WIB.
- `tanda_terima_muat.json`: syncId **65**, snapshotSha256 **persis sama** dengan terbitan, sumber `saveSnapshotByRef`, dimuatPada **20:06:05.913 WIB** → jeda terbit → termuat **±4,5 detik**, otomatis.

### 4. Batas serahan Garmin

Fakta serahan, tanpa spekulasi: pada ketiga pengambilan run #65 malam ini, data detak jantung 3 Des dari Garmin berhenti di sampel pukul **14:58**. Tidak ada sampel sesudah jam itu di payload mana pun yang diterima run ini.

## Pesan sistem

**MSG-GBG-20261203-057 — Data Ingestion → Diagnostics Supervisor**
**Jenis:** LEARNING_SHARE / LAPORAN VERIFIKASI
**Topik:** Sinkron #65 melaporkan 0 berubah — terverifikasi benar dari data mentah

Isi: Menjawab pertanyaan user 20:10 WIB. (1) Ambilan #65 untuk 2026-12-03 byte-identik dengan #64 (berkas isi bf230e62…/755bc8c6…, 7.854 byte): 388 sampel bernilai, terakhir 14:58 → 55 bpm; seri tersimpan sama. Garmin tidak menyerahkan sampel sesudah 14:58 pada run 20:02. (2) Penghitung berubah = hash isi per record daily+activities sebelum vs sesudah run (state_hashes/diff_states di sync.py); 96/96 record hash-identik; 3 Des terbukti masuk himpunan ambilan #65 (dailyHeartRate 3×, usersummary/HRV/tidur harian untuk 2026-12-03, semua hash isi sama dengan #64) — 0 berubah adalah konsekuensi isi identik, bukan tanggal terlewat. (3) Muat #65 sehat: tanda terima syncId 65, SHA cocok terbitan (27b252cb…), dimuat 20:06:05.913, jeda ±4,5 detik sesudah terbit 20:06:01.436. Tidak ada tindakan lanjut yang dibutuhkan; substrat dipersilakan menilai bila ada pola yang perlu dicatat.
