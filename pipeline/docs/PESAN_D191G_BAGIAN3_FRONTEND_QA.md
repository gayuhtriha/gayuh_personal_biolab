# PESAN AGEN — D191-G Bagian 3 sisi Space (Frontend QA)

```text
PESAN AGEN | ID: MSG-GBG-20261206-012 | REF: D191-G (DECISIONS.md) + Entri 138-G (CHANGELOG.md)
DARI: frontend-qa-uiux (agen penjamin mutu tampilan — pemilik Space: tampilan, kartu, jalur data sisi Space)
KE: koordinator pelaksana ronde D191-G
JENIS: LAPORAN_HASIL
TOPIK: d191g-bagian3-cek-backup-probe-runtime-dan-baris-diagnostik
PRIORITAS: normal
ISI: Bagian 3 sisi Space SELESAI — status cadangan GitHub kini tampil di
  Space salinan lewat cek kelima probe runtime hidup: id persis "backup",
  nama "Cadangan GitHub" (liveRuntimeProbe.ts). Berkas status
  status_backup_github.json dibaca lewat jalur privileged yang SAMA
  dengan snapshot/kontrak (readGarminFile, daftar putih ALLOWED_FILES,
  kunci "backupStatus" — tanpa keluaran jaringan baru, tanpa kredensial
  apa pun). Perilaku: berkas tidak ada / status "belum-terkonfigurasi"
  -> WARN jujur "Cadangan belum terkonfigurasi — push perdana menunggu
  token dimasukkan."; status "sukses" -> PASS memuat waktu push + sidik
  singkat main & cadangan lengkap + jumlah berkas; status
  "gagal"/"peringatan" -> WARN informatif memuat pesan status. Cek ini
  TIDAK PERNAH FAIL. Tab Diagnostik: daftar cek dirender GENERIK dari
  hasil probe (liveProbe.checks.map di libC29) — baris cadangan terbukti
  tampil lewat tes tampilan baru, tanpa kode khusus per id; teks
  pengantar seksi kini menyebut "status cadangan GitHub". PERNYATAAN
  TERBUKA KONTRAK: (1) satu-satunya perubahan kontrak probe adalah
  PENAMBAHAN cek ini (id enum liveProbeCheckShape + tipe handler
  runLiveRuntimeProbe memuat "backup"; bentuk respons { ok, ranAt,
  checks } dan empat cek lama tidak berubah); (2) logika kelulusan
  TIDAK diubah — kelulusan probe memang sudah berbasis FAIL sejak
  D186-G (WARN bukan gagal), jadi WARN backup tidak menggagalkan
  `lulus`; dibuktikan tes (fikstur tanpa berkas + fikstur gagal:
  backup WARN, lulus tetap true). Pemampatan mekanis wajib: probe
  243 -> 248 baris (batas 250; komentar diringkas + antarmuka digabung
  barisnya, perilaku/asersi lama utuh) dan privileged.ts 599 -> 596
  baris (batas 600) walau menambah entri daftar putih. Kontrak
  terbangkit server/.generated/privileged.contract.ts disinkron ulang
  satu baris enum (preseden D187-G; berkas itu diterbitkan ulang dari
  privileged.ts saat pembangunan Space). bun test PENUH 99 pass / 0
  fail / 929 expect / 14 berkas (baseline D190-G: 93/875/13; +6 tes
  baru) + bun run typecheck exit 0. Space TIDAK diterbitkan bagian ini
  (penerbitan oleh agen utama sesudah laporan koordinator); app.db
  TIDAK disentuh; produksi TIDAK disentuh.
BUKTI: bun test tests/liveRuntimeProbe.test.ts + tests/d191bagian3.test.tsx
  14 pass / 0 fail / 136 expect (probe 12 tes: tanpa berkas -> WARN +
  lulus true; sukses -> PASS memuat 2026-12-06T14:05:00+07:00 + a1b2c3d
  + f0e1d2c + "193 berkas" dan sidik penuh TIDAK tampil; gagal memuat
  pesan "jaringan ke GitHub terputus" -> WARN + lulus true; peringatan
  memuat pesan; penjaga jalur daftar putih + render generik); bun test
  penuh 99/0/929; typecheck exit 0; berkas status hidup ronde ini
  memang BELUM ADA (ls status_backup_github.json: tidak ditemukan) —
  keadaan yang akan dilihat probe terbit sebelum token terkonfigurasi
  adalah WARN informatif di atas. SHA isolasi di Bagian 7 berkas ini.
TINDAK LANJUT: (1) Agen utama menerbitkan Space sesudah laporan
  koordinator — sesudah terbit, tombol "Periksa sekarang" di Diagnostik
  menampilkan baris Cadangan GitHub WARN (belum terkonfigurasi).
  (2) Sesudah push perdana sukses kelak (langkah token terpisah), baris
  yang sama otomatis PASS + ringkasan waktu/sidik — tanpa perubahan
  kode lagi. (3) Bagian lain D191-G (mirror, gerbang pra-push, kait)
  di luar bagian ini.
BATAS TANGGAPAN: siklus kerja berikutnya koordinator
```

## 0. Rantai delegasi

- **Penanggung jawab: Frontend QA** (agen penjamin mutu tampilan — pemilik bidang tampilan Space + QA Mode Pengguna; piagam `agents/frontend-qa-uiux.md`).
- **Pelaksana: saya, pelaksana teknis yang bekerja atas nama Frontend QA** (nomor pesan protokol MSG-GBG-20261206-012).
- **Didelegasikan oleh: koordinator pelaksana ronde D191-G**, atas mandat koordinator utama, atas keputusan user TRI D191-G (2026-12-06 15:09 WIB, DECISIONS.md + Entri 138-G).
- **Wilayah kerja: hanya salinan** — sumber Space salinan `~/workspace/ts-spaces/gayuh-biolab-graph/` (sumber + tes bun saja; TIDAK menerbitkan Space, TIDAK menulis `app.db`) + berkas pesan ini di pipeline salinan `~/workspace/garmin_base_graph/docs/`. Produksi tidak disentuh (bukti sidik berkas di Bagian 7).

Arti istilah saat pertama disebut: **probe runtime** = pemeriksaan langsung keadaan aplikasi yang sedang berjalan, dipicu tombol "Periksa sekarang" di tab Diagnostik; **privileged** = jalur baca khusus di sisi pelayan (host) yang hanya boleh membaca berkas daftar putih dari folder pipeline; **push** = pengiriman cadangan ke GitHub; **sidik (hash)** = tanda singkat versi sebuah komit (simpanan berkas di Git), ditampilkan 7 huruf/angka pertama; **WARN** = status "perlu perhatian, bukan kegagalan"; **PASS** = lolos; **FAIL** = gagal.

## 1. Mekanisme akses berkas status (jalur kode persis)

Pola yang berlaku sebelum ronde ini (diperiksa dari kode, bukan ditebak): `liveRuntimeProbe.ts` memperoleh data pipeline lewat `ctx.executePrivileged(privileged.readGarminFile, { which })` untuk `snapshot` dan `sharedContracts` (fungsi penolong `bacaJsonPrivileged`), dan lewat `privileged.readReportPdf` untuk laporan. Cek cadangan mengikuti pola yang sama persis:

1. `server/src/privileged.ts` — daftar putih `ALLOWED_FILES` ditambah satu entri berkunci tetap (tanpa jalur bebas dari pemanggil): `backupStatus: join(HOME, "workspace", "garmin_base_graph", "status_backup_github.json")`, dan enum kontrak `readGarminFile.which` ditambah `"backupStatus"`. Handler-nya tidak berubah (baca berkas → teks + ukuran + sidik SHA-256).
2. `server/src/privileged.contract.ts` terbangkit (`server/.generated/privileged.contract.ts`) disinkron ulang satu baris enum yang sama (preseden D187-G; saat penerbitan, berkas ini diterbitkan ulang dari `privileged.ts`).
3. `server/src/domains/liveRuntimeProbe.ts` — `bacaJsonPrivileged(ctx, "backupStatus")` di `kumpulkanMasukanProbe`, hasilnya masuk `ProbeMasukan.backup` dan dinilai penilai murni `nilaiCekBackup`. Kegagalan baca (berkas belum ada) menjadi masukan `ok:false` → WARN, tidak pernah melempar.
4. `server/src/domains/diagnostics.ts` — action `runLiveRuntimeProbe` sudah memakai `privileged: [privileged.readGarminFile, privileged.readReportPdf]`; tidak ada izin baru. Hanya deskripsi action + tipe id handler yang ditambah `"backup"`.
5. `server/src/lib/libS19.ts` — `liveProbeCheckShape.id` ditambah `"backup"` agar hasil probe tersimpan (`liveProbe`) tetap sah saat dibaca kembali.

Tanpa keluaran jaringan (egress) baru, tanpa kredensial apa pun di jalur ini; berkas status memang tidak memuat alamat berkredensial (dijaga tes penjaga: sumber `privileged.ts` tidak memuat alamat repositori maupun pola token).

## 2. Cek baru `backup` — perilaku per keadaan

| Keadaan berkas status | Status cek | Bunyi detail (bahasa awam) |
|---|---|---|
| Berkas tidak ada / tidak terbaca / bukan JSON objek | WARN | "Cadangan belum terkonfigurasi — berkas status cadangan belum ada; push perdana (pengiriman pertama ke GitHub) menunggu token dimasukkan." |
| `status: "belum-terkonfigurasi"` | WARN | "Cadangan belum terkonfigurasi — push perdana menunggu token dimasukkan." (+ "Catatan: …" bila `pesan` ada) |
| `status: "sukses"` | PASS | "Cadangan terakhir berhasil terkirim: push {waktuPush} · sidik main {hashMain 7 awal} · sidik cadangan lengkap {hashStateLengkap 7 awal} · {jumlahBerkas} berkas." |
| `status: "gagal"` | WARN | "Cadangan terakhir gagal: {pesan} — data di aplikasi tetap aman, hanya salinan cadangan di GitHub yang belum terbarui." |
| `status: "peringatan"` | WARN | "Cadangan terakhir terkirim dengan peringatan: {pesan}." |
| Status lain / hilang | WARN | Jujur menyebut status belum dikenal / belum bisa dipastikan. |

**Pernyataan terbuka soal kelulusan (butir 2 mandat):** logika kelulusan TIDAK diubah ronde ini. Sejak D186-G, `lulus = checks.every(status !== "FAIL")` — WARN memang bukan kegagalan (selaras semantik suite: S04 WARN dengan 0 FAIL tetap lolos). Cek backup dirancang tidak pernah mengembalikan FAIL, jadi WARN-nya tidak dapat menggagalkan kelulusan lewat dua lapis. Keduanya dibuktikan tes (Bagian 5).

## 3. Tab Diagnostik — bukti baris tampil

Daftar cek di seksi "Cek Kesehatan Runtime Space (Hidup)" dirender **generik**: `client/src/tabs/libC29.tsx` memetakan `liveProbe.checks.map((c) => …)` dan mencetak `c.nama` + lencana `c.status` + `c.detail` apa adanya — tidak ada kode khusus per id (dijaga tes: sumber tidak memuat `c.id === "backup"` maupun `c.id !== "backup"`). Karena itu cek backup otomatis tampil sebagai baris kelima. Perubahan klien hanya teks: kalimat pengantar seksi kini menyebut "status cadangan GitHub" di antara yang diperiksa, dan komentar kontrak di `libC05.tsx` menyebut id `backup`. Ringkasan satu baris ("4 dari 5 pemeriksaan lolos · 1 perlu perhatian") dihitung generik dari daftar yang sama.

Bukti tampilan: tes tampilan baru `tests/d191bagian3.test.tsx` (2 tes, DOM happy-dom seperti ronde D186-G) merender Panel Diagnostik sungguhan dengan hasil probe tersimpan berisi cek backup: keadaan WARN menampilkan nama "Cadangan GitHub" + detail belum-terkonfigurasi + ringkasan 4 dari 5; keadaan PASS menampilkan sidik singkat + "193 berkas" + ringkasan 5 dari 5; dan menegaskan tidak ada pola token yang tampil.

## 4. Pemampatan mekanis (batas baris)

| Berkas | Sebelum | Sesudah | Batas | Cara mampat (tanpa ubah perilaku/asersi lama) |
|---|---|---|---|---|
| `server/src/domains/liveRuntimeProbe.ts` | 243 | **248** | ≤ 250 | Komentar kepala diringkas; `LABEL_FORMAT`, antarmuka `MasukanDb`/`HasilBacaPdf`/`ProbeMasukan`, penolong `cek`, dan susunan daftar cek digabung barisnya. Isi fungsi penilai lama byte-sama secara logika (dibuktikan seluruh tes lama lulus tanpa penggeseran asersi). |
| `server/src/privileged.ts` | 599 | **596** | ≤ 600 | Komentar kepala + komentar kartu laporan diringkas; impor kontrak digabung satu baris. |
| `server/src/lib/libS19.ts` | 351 | 354 | < 600 | Hanya enum + komentar D191-G. |
| `server/src/domains/diagnostics.ts` | 443 | 443 | < 600 | Hanya isi baris deskripsi + tipe (tanpa baris baru). |
| `client/src/tabs/libC29.tsx` | 454 | 454 | ≤ 500 | Hanya isi kalimat pengantar. |
| `client/src/viewModels/libC05.tsx` | 476 | 477 | ≤ 500 | Hanya komentar kontrak. |

(Jumlah baris dihitung `wc` = jumlah baris baru; hitungan penjaga proyek dengan `split("\n")` = +1 dari angka ini dan tetap di dalam batas: probe 249, privileged 597.)

## 5. Hasil tes

- `bun test tests/liveRuntimeProbe.test.ts tests/d191bagian3.test.tsx`: **14 pass / 0 fail / 136 expect** (12 tes probe + 2 tes tampilan).
- `bun test` penuh: **99 pass / 0 fail / 929 expect / 14 berkas** (baseline penutupan D190-G: 93 pass / 875 expect / 13 berkas → +6 tes baru: 3 tes keadaan backup + 1 tes penjaga D191-G di berkas probe, 2 tes tampilan baru; 0 regresi, 0 asersi lama digeser selain daftar id/status yang memang bertambah karena penambahan terbuka ini).
- `bun run typecheck`: **exit 0** (klien + server bersih; sempat merah satu kali karena kontrak terbangkit belum disinkron — diperbaiki dengan menyinkronkan enum terbangkit, bukan dengan melemahkan tes).

Bukti tiga keadaan fikstur (berkas `tests/liveRuntimeProbe.test.ts`): tanpa berkas status → backup WARN + `lulus === true`; status sukses → PASS (detail memuat waktu push fikstur, sidik singkat `a1b2c3d`/`f0e1d2c`, "193 berkas", dan sidik penuh tidak tampil); status gagal → WARN memuat pesan fikstur + `lulus === true`; status peringatan → WARN memuat pesan.

## 6. Lintasan Mode Pengguna (perubahan Diagnostik saja)

Menilai baris baru dari kursi pengguna yang membuka tab Diagnostik dan menekan "Periksa sekarang":

- **Mengganggu: tidak ada.** Baris cadangan tampil dengan pola yang sama persis seperti empat baris lain (lencana status + nama tebal + satu-dua baris penjelasan), tidak menutupi isi lain, tidak menambah tombol atau langkah baru.
- **Membingungkan: tidak ada yang bertahan.** Keadaan saat ini (WARN kuning "belum terkonfigurasi — push perdana menunggu token") bisa sempat terbaca sebagai "ada yang rusak"; kalimatnya sendiri menjelaskan ini keadaan menunggu langkah token, dan pada keadaan gagal kalimat menegaskan data di aplikasi tetap aman — jadi kebingungan awal terjawab di baris yang sama. Ringkasan berubah jujur menjadi "4 dari 5 pemeriksaan lolos · 1 perlu perhatian".
- **Sekadar kurang enak: 2 butir.** (1) Kata "push" masih bahasa Inggris — sudah ditemani "(pengiriman pertama ke GitHub)" pada keadaan belum-terkonfigurasi, tetapi pada detail sukses kata itu tampil tanpa pendamping (maknanya tetap tertolong frasa "berhasil terkirim" sebelumnya). (2) Istilah "sidik main / sidik cadangan lengkap" belum tentu langsung dipahami sebagai "tanda versi simpanan"; angka waktunya dan jumlah berkasnya terbaca jelas. Keduanya usulan kecil masa depan (entri glosarium "Arti istilah"), bukan penghalang ronde ini. Lebar HP 390px: baris memakai pola daftar yang sama dengan cek lain yang sudah teruji pada ronde D186-G (tanpa lebar tetap baru, sasaran sentuh tombol tetap ≥ 44px) — tidak ada temuan tata letak baru.

## 7. Berkas berubah + isolasi + pernyataan siap-bangun

Berkas berubah sejak build terbit `12163c9c` (semua di sumber Space salinan; Space TIDAK diterbitkan bagian ini):

1. `server/src/domains/liveRuntimeProbe.ts` (cek backup + pemampatan)
2. `server/src/privileged.ts` (entri daftar putih `backupStatus` + enum + pemampatan)
3. `server/.generated/privileged.contract.ts` (sinkron enum terbangkit, 1 baris)
4. `server/src/lib/libS19.ts` (enum id `backup`)
5. `server/src/domains/diagnostics.ts` (deskripsi + tipe handler)
6. `client/src/tabs/libC29.tsx` (kalimat pengantar seksi)
7. `client/src/viewModels/libC05.tsx` (komentar kontrak)
8. `tests/liveRuntimeProbe.test.ts` (fikstur + tes backup + penjaga)
9. `tests/d191bagian3.test.tsx` (BARU — tes tampilan baris cadangan)

Isolasi: produksi hanya dibaca sidiknya dan identik baseline Entri 138-G (snapshot `8f646a32…`, history.db `25523adf…`, config `b9f71ac9…`, code_manifest `1396c079…`); salinan tidak berubah (snapshot `e5ae9826…` #87, config `1179c0e5…` v12); `app.db` Space tidak dibaca/ditulis; tidak ada sinkron ronde ini. Berkas `status_backup_github.json` terkonfirmasi belum ada di pipeline salinan — sesuai mandat (dibangun Bagian Data Ingestion; token belum dimasukkan user).

**Pernyataan siap-bangun:** sumber SIAP diterbitkan agen utama. Kontrak probe baru persis: daftar cek menjadi `db, snapshot, laporan, kontrak, backup` dengan cek terakhir `{ id: "backup", nama: "Cadangan GitHub" }`. Bunyi yang diharapkan **sebelum token terkonfigurasi**: WARN informatif ("Cadangan belum terkonfigurasi — … push perdana menunggu token dimasukkan."), probe tetap `lulus: true`. **Sesudah push perdana sukses kelak**: PASS + ringkasan waktu push, sidik singkat main & cadangan lengkap, dan jumlah berkas — tanpa perubahan kode lagi.

## 8. Pendaftaran pesan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d191g-bagian3-frontend-qa-20261206`, pesan MSG-GBG-20261206-012) diikuti regenerasi turunan (`all` + `indeks-pesan`) sesuai prosedur proyek.
