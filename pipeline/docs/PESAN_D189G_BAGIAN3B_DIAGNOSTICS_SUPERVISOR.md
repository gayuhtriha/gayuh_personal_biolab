# PESAN AGEN — D189-G Bagian 3b sisi probe (Diagnostics Supervisor)

```text
PESAN AGEN | ID: MSG-GBG-20261206-003 | REF: D189-G (DECISIONS.md) + Entri 133-G (CHANGELOG.md) + MSG-GBG-20261206-002 (Verification Gate, Bagian 5)
DARI: diagnostics-supervisor (agen pengawas diagnostik — pemilik probe runtime hidup + tab Diagnostik Space)
KE: orchestrator (koordinator pelaksana ronde D189-G)
JENIS: SOLUTION_OFFER
TOPIK: d189g-bagian3b-penyelarasan-probe-live-runtime-skema-v10
PRIORITAS: normal
ISI: Bagian 3b sisi probe SELESAI: liveRuntimeProbe.ts diselaraskan ke skema
  v10 — cek snapshot kini menuntut schemaVersion 10 (lewat FIKSTUR_KONTRAK),
  62 kunci tingkat atas, blok perangkat dengan ID persis 3474922726, DAN blok
  baru petaPanasDetakJam (dua lensa berbentuk objek + ambangSkalaBpm persis
  [40, 75, 110]); teks detail menyebut v10/62 kunci dan keterangan dua sumber
  D188-G (pindaian jam vs profil pengguna terisi/kosong) dipertahankan utuh,
  termasuk cabang WARN. Modul DIPAMPATKAN 249 -> 243 baris (batas khusus 250).
  tests/liveRuntimeProbe.test.ts diselaraskan (fikstur v10 dibangun di dalam
  tes dari snapshot v9 hidup — lihat Bagian 2). Hasil: bun test PENUH
  83 pass / 0 fail / 776 expect (sebelumnya 81 pass / 2 fail / 753 expect —
  kedua fail lama di berkas ini HILANG karena penyelarasan, bukan pelonggaran);
  bun run typecheck exit 0. Deskripsi probe di diagnostics.ts:428 diselaraskan
  ke v10/62 kunci (hanya baris teks itu). Snapshot terbit MASIH v9 — probe
  hidup di Space terbit baru lulus penuh sesudah sinkron Bagian 4 + penerbitan.
BUKTI: jalan tes pelaksana sesi ini — bun test tests/liveRuntimeProbe.test.ts
  8 pass / 0 fail / 82 expect; bun test penuh 83 pass / 0 fail / 776 expect;
  bun run typecheck exit 0 (tsc klien + server). SHA isolasi di Bagian 5.
TINDAK LANJUT: (1) Frontend QA (MSG-GBG-20261206-004): snapshotFileShape server
  + kartu — catatan: suite bun PENUH sesi ini sudah hijau 0 fail, jadi tidak
  ada kegagalan tertunda-Frontend-QA yang terbukti dari sisi probe. (2)
  Orchestrator Bagian 4: 1x sinkron resmi menerbitkan snapshot v10; sesudah
  penerbitan, jalankan runLiveRuntimeProbe({}) — hasil yang diharapkan
  tertulis di Bagian 4 berkas ini. (3) Penutup: daftarkan berkas pesan ini
  ke manifes (deploy_tools.py TIDAK disentuh bagian ini).
BATAS TANGGAPAN: siklus kerja berikutnya koordinator (penutupan D189-G)
```

## 0. Rantai delegasi (siapa penanggung jawab, siapa pelaksana, siapa mendelegasikan)

- **Penanggung jawab: Diagnostics Supervisor** (agen pengawas diagnostik — pemilik probe runtime hidup + tab Diagnostik Space; piagam `agents/diagnostics-supervisor.md`).
- **Pelaksana: saya, pelaksana teknis di bawah piagam Diagnostics Supervisor**.
- **Didelegasikan oleh: koordinator pelaksana ronde D189-G**, atas mandat koordinator utama, atas keputusan user TRI D189-G (2026-12-06 10:16 WIB, DECISIONS.md).
- **Wilayah kerja: hanya salinan** — sumber Space salinan `~/workspace/ts-spaces/gayuh-biolab-graph/` (tiga berkas di Bagian 1–3) + berkas pesan ini di pipeline salinan `~/workspace/garmin_base_graph/docs/`. Produksi TIDAK disentuh (bukti SHA di Bagian 5).

Arti istilah saat pertama disebut: **probe** = pemeriksaan kesehatan singkat yang benar-benar dijalankan segar di dalam aplikasi setiap kali dipicu (bukan membaca arsip lama); **schemaVersion** = nomor versi bentuk snapshot (daftar isi data yang dikirim pipeline ke aplikasi); **bpm** = denyut jantung per menit; **fikstur** = data contoh tetap untuk tes; **lensa** = dua cara melihat data peta panas yang sama (30 hari terakhir vs seluruh riwayat).

## 1. Perubahan probe — `server/src/domains/liveRuntimeProbe.ts` (249 → **243 baris**, batas khusus ≤ 250 ✓)

Kontrak action TIDAK berubah: `runLiveRuntimeProbe`, argumen `{}`, respons `{ ok, ranAt, checks: [{id, nama, status, detail}] }`, id tepat `db`/`snapshot`/`laporan`/`kontrak` dengan urutan sama; hasil tetap tersimpan ke field `liveProbe`; `runSpaceTests` tetap pembaca arsip murni.

| Titik | Sebelum (v9) | Sesudah (v10) |
|---|---|---|
| Komentar kepala modul, cek (b) | "snapshot v9 termuat (skema 9, 61 kunci, blok perangkat)" | "snapshot v10 termuat (skema 10, 62 kunci, blok perangkat + blok peta panas detak per jam) — diselaraskan D189-G Bagian 3b" |
| Konstanta pin kunci | `JUMLAH_KUNCI_SNAPSHOT_V9 = 61` | `JUMLAH_KUNCI_SNAPSHOT_V10 = 62` (komentar pin diperbarui: menambah kunci => FAIL jujur, naikkan pin pada ronde yang sama) |
| Nama cek snapshot | "Snapshot kesehatan v9 yang termuat" | "Snapshot kesehatan v10 yang termuat" |
| Versi skema yang dituntut | tetap dibandingkan ke `FIKSTUR_KONTRAK.schemaVersionSnapshot` — nilainya kini **10** (diubah Verification Gate di `libS19.ts`, bukan wilayah berkas ini) | sama — probe otomatis menuntut v10 dan menolak v9 |
| Jumlah kunci | FAIL bila ≠ 61, teks "Snapshot v9 membawa …" | FAIL bila ≠ **62**, teks "Snapshot v10 membawa … kunci tingkat atas, diduga 62" |
| Blok `perangkat` | wajib ada; `device_id` hanya dituntut string tak-kosong | wajib ada; `device_id` wajib **persis `3474922726`** (ID jam yang tercatat; nilai lain/kosong/null => FAIL menyebut nilai yang ditemukan); `status` tetap wajib string tak-kosong |
| Blok `petaPanasDetakJam` | tidak diperiksa (belum ada) | **BARU, mengikuti pola validator blok yang sudah ada**: (i) kehadiran sudah dijaga `masalahSnapshotTerhadapFikstur` (blok wajib AG87); (ii) probe menambah bentuk dasar — blok berbentuk objek; `ambangSkalaBpm` wajib persis `[40, 75, 110]`; `lensa30Hari` dan `lensaSeluruhRiwayat` wajib hadir sebagai objek. Kegagalan tiap sub-cek = FAIL beralasan awam tersendiri. Isi matriks 7×24 tidak diperiksa probe (itu wilayah validator skema pipeline `schema_contract` + AG87) — probe tidak digelembungkan. |
| Teks FAIL "belum termuat" | "Berkas snapshot v9 sah, tetapi …" | "Berkas snapshot v10 sah, tetapi …" |
| Cabang WARN (rentang / waktu terbit berbeda) | "Snapshot v9 sah (61 kunci …). Pindaian jam: …; profil pengguna: …" | "Snapshot v10 sah (62 kunci …)" — keterangan dua sumber D188-G **dipertahankan persis**: `Pindaian jam: {status}; {profil pengguna: terisi/kosong}` dari `config.profil_perangkat` (hanya terisi bila nama DAN firmware string tak-kosong; nama/firmware tidak pernah ditulis — penjaga tanpa-hardcode di tes tetap berlaku dan lulus) |
| Detail PASS | "Snapshot v9 termuat: 61 kunci, blok perangkat ada (ID …, status …), rentang …" | "Snapshot **v10** termuat: **62 kunci**, blok perangkat ada (ID 3474922726, status …), **blok peta panas detak ada**, rentang …. Status perangkat di atas adalah hasil pindaian jam; profil pengguna: terisi/kosong." |

Pemampatan agar tetap ≤ 250 baris: komentar kepala dipadatkan (20 → 16 baris), komentar konstanta pin 3 → 2 baris, komentar `keteranganProfilPengguna` 5 → 3 baris, dua blok `if` bertingkat di cek perangkat digabung menjadi baris tunggal — bersih −6 baris sesudah penambahan validasi blok baru (+6 baris). **Jumlah baris akhir: 243** (ukuran hitung tes `split("\n")` = 244 ≤ 250 ✓).

## 2. Perubahan tes — `tests/liveRuntimeProbe.test.ts`

### 2.1 Cara fikstur v10 dibangun (dinyatakan sesuai mandat)

Snapshot terbit saat ini masih v9 (sinkron resmi Bagian 4 belum berjalan), jadi `masukanSehat()` tidak lagi membaca `snapshot.json` mentah. Fungsi baru **`snapshotUjiV10()`**: membaca snapshot v9 hidup, lalu **membangun bentuk v10 di dalam tes** — `schemaVersion` dinaikkan ke 10 dan blok `petaPanasDetakJam` berbentuk sah ditambahkan (dua lensa, tiap lensa matriks `medianBpm` 7×24 berisi null + `jumlahSampel` 7×24 berisi 0 + `ringkasan {totalTitik: 0, slotTenang: null, slotAktif: null}`; lensa 30 hari membawa `jendelaDari`/`jendelaSampai` dari rentang snapshot; `ambangSkalaBpm: [40, 75, 110]`). Bentuk ini meniru blok nyata modul resmi `peta_panas_detak.py` yang sudah divalidasi Computation atas snapshot uji v10 (MSG-GBG-20261206-001: validasi auto & full 0 pelanggaran). Bila berkas hidup kelak sudah v10 (sesudah sinkron Bagian 4), fungsi ini memakai berkas apa adanya — jalur bangun tidak terpakai lagi. Seluruh masukan lain (db dari `days`/rentang snapshot yang sama, laporan dari penunjuk + PDF nyata, kontrak dari `shared_contracts.json`) tetap dinamis dari berkas hidup seperti pola lama.

### 2.2 Kedua tes yang sebelumnya gagal — asersi sebelum/sesudah

| Tes | Sebelum (81 pass / 2 fail, laporan Verification Gate MSG-002) | Sesudah (berkas ini: 8 pass / 0 fail / 82 expect) |
|---|---|---|
| "masukan sehat dari berkas hidup: keempat cek PASS dan probe lulus" | **FAIL**: masukan dari snapshot v9 hidup ditolak probe di gerbang versi — `schemaVersion 9 ≠ FIKSTUR 10` => status cek = `[PASS, FAIL, PASS, PASS]`, `lulus = false`; asersi detail masih menuntut teks lama `"61 kunci"` | **PASS**: masukan dibangun menjadi v10 (Bagian 2.1) + probe selaras v10 => status `[PASS, PASS, PASS, PASS]`, `lulus = true`; asersi detail diperbarui (bukan dilonggarkan — ditambah): memuat `"Snapshot v10 termuat"`, `"62 kunci"`, dan `"blok peta panas detak ada"` |
| "D188-G Bagian 3a: detail cek snapshot membedakan pindaian jam vs profil pengguna (terisi/kosong)" | **FAIL**: cabang pertama (profil terisi) mengharap `status PASS`, tetapi penilai mengembalikan FAIL versi-skema sebelum mencapai keterangan profil | **PASS**: seluruh asersi D188-G **dipertahankan tanpa diubah** — cabang terisi PASS + "pindaian jam" + "profil pengguna: terisi" (dan bukan "kosong"); cabang profil null PASS + "kosong"; mutasi profil dihapus / profil null => "kosong"; cabang WARN membawa "Pindaian jam:" + "profil pengguna: terisi". Kini terpenuhi karena masukan berbentuk v10 dan probe memvalidasi v10 |

### 2.3 Mutasi negatif yang diperbarui/ditambah (tes "(b) mutasi negatif snapshot")

- **Diperbarui**: mutasi versi lama `schemaVersion: 8` → **`schemaVersion: 9`** — versi sebelum v10 kini yang wajib DITOLAK (FAIL).
- **Dipertahankan**: satu kunci dihapus (`ambientStrain`, 62 → 61) => FAIL; blok `perangkat` dihapus => FAIL; `device_id = null` => FAIL; snapshot tak terbaca => FAIL.
- **BARU (D189-G)**: `device_id` diganti nilai lain (`"1234567890"`) => FAIL; blok `petaPanasDetakJam` **dihapus** (kunci 62 → 61) => FAIL; `ambangSkalaBpm` digeser menjadi `[40, 75, 111]` => FAIL; satu lensa (`lensaSeluruhRiwayat`) dihapus => FAIL.
- **Penjaga tanpa-hardcode dipertahankan utuh** (tes "penjaga kejujuran E-31"): modul probe tidak boleh memuat nama perangkat/firmware sebagai teks; batas baris probe ≤ 250, `diagnostics.ts`/`libS19`/`libS20`/`libS21` < 600; pola run kosong karangan tetap dilarang; perbandingan byte/SHA penunjuk di handler privileged tetap terkunci. Semua lulus.

Jumlah expect berkas probe: 76 (keadaan D188-G) → **82**.

## 3. Deskripsi probe — `server/src/domains/diagnostics.ts` (hanya 1 baris teks)

Baris deskripsi action `runLiveRuntimeProbe` (sekitar baris 428, ditinggalkan Verification Gate khusus untuk bagian ini): "(b) ketersediaan & keutuhan snapshot **v9** termuat (skema **9, 61 kunci**, blok perangkat; …)" → "(b) ketersediaan & keutuhan snapshot **v10** termuat (skema **10, 62 kunci**, blok perangkat **+ blok peta panas detak**; …)". Tidak ada baris lain di berkas ini yang disentuh; jumlah baris berkas tetap **443**.

## 4. Hasil tes penuh + hasil probe hidup yang DIHARAPKAN pasca-sinkron

- `bun test tests/liveRuntimeProbe.test.ts`: **8 pass / 0 fail, 82 expect**.
- `bun test` PENUH: **83 pass / 0 fail, 776 expect** (12 berkas) — naik dari 81 pass / 2 fail / 753 expect (MSG-002); kedua fail lama hilang dan **tidak ada fail lain**, termasuk tidak ada kegagalan yang terbukti disebabkan bentuk snapshot server yang belum v10 (bila muncul, itu akan dinyatakan tertunda-Frontend-QA — nyatanya suite hijau penuh).
- `bun run typecheck`: **exit 0** (tsc klien + server).
- **Hasil yang diharapkan dari probe HIDUP pasca-sinkron v10 + penerbitan** (kontrak untuk agen utama menjalankan `runLiveRuntimeProbe({})` di Space terbit): **4 cek PASS, `lulus: true`** —
  - `db` PASS (basis data sehat);
  - `snapshot` PASS dengan detail: "Snapshot v10 termuat: **62 kunci**, blok perangkat ada (ID **3474922726**, status menunggu_sinkron_perangkat), blok peta panas detak ada, rentang … . Status perangkat di atas adalah hasil pindaian jam; **profil pengguna: terisi**." (profil terisi karena config v12 memuat nama + firmware — dibaca dari data, tidak dikarang);
  - `laporan` PASS (ketiga PDF terbaca & cocok penunjuk sinkron baru Bagian 4);
  - `kontrak` PASS (versiKontrak v1 sama dengan kontrak bawaan Space).
- Sinkron / deploy gate / close_round_gate: **TIDAK dijalankan** bagian ini (jatah Orchestrator Bagian 4 + penutup).

## 5. Isolasi — pernyataan tidak tersentuh (SHA-256 diukur di awal & akhir pekerjaan, identik)

- Produksi `~/workspace/garmin_base/`: snapshot.json **51d9331b…**, history.db **d875fc99…**, config.json **b9f71ac9…** — ketiganya identik baseline Entri 133-G; produksi + Space produksi tidak disentuh sama sekali.
- Salinan `snapshot.json`: **588a29af… — TIDAK BERUBAH**, dan snapshot terbit **masih v9 (61 kunci)** — tidak diubah bagian ini; snapshot v10 lahir dari sinkron resmi Bagian 4.
- Salinan `config.json`: **1179c0e5… — TIDAK BERUBAH** (config v12 utuh).
- Berkas wilayah agen lain TIDAK diedit: `libS19.ts` (AG87 — milik Verification Gate), berkas Frontend QA, dan `diagnostics.ts` di luar satu baris deskripsi probe di Bagian 3.

## 6. Pencatatan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d189g-bagian3b-diagnostics-supervisor-20261206`, pesan MSG-GBG-20261206-003) diikuti regenerasi turunan (`all` + `indeks-pesan`) sesuai prosedur proyek.
- Berkas baru untuk pendaftaran manifes oleh penutup: berkas pesan ini (`docs/PESAN_D189G_BAGIAN3B_DIAGNOSTICS_SUPERVISOR.md`). Berkas Space yang berubah (di luar manifes pipeline): `server/src/domains/liveRuntimeProbe.ts`, `tests/liveRuntimeProbe.test.ts`, `server/src/domains/diagnostics.ts` (1 baris teks).
