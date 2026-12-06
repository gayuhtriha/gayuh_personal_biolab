# Brief Perbaikan Space — Kartu Beban di Luar Olahraga (Audit Total 2026-12-03)

Untuk dieksekusi agen induk lewat jalur artefak pada Space salinan
`gayuh-biolab-graph`. Sumber kebenaran: D130-G + dokumen audit
`docs/research/AUDIT_TOTAL_AMBIENT_2026-12-03.md`. Pipeline sudah
diperbaiki dan menerbitkan kontrak blok baru (aditif, schemaVersion
tetap 7); brief ini hanya sisi tampilan. Produksi tidak disentuh.

## Latar satu paragraf

Snapshot #57 membuktikan tiga fokus tanggal dalam satu kartu: ringkasan
menilai 3 Des (belum berdata), sel 3 Des berstatus "Belum berjalan", dan
panel rincian membuka Sel Siang milik **1 Des** (beban 28,6) — padahal
`defaultCell` pipeline saat itu menunjuk Sel **Sore**. Pipeline kini
menilai SATU tanggal (tanggal target, atau hari berdata terakhir dalam
minggu yang sama bila target belum berdata) dan menerbitkan jangkar
tanggal eksplisit. Space harus mengikuti jangkar itu persis.

## Kontrak blok baru (yang harus dikonsumsi)

Blok `ambientStrain` (semua perubahan aditif dari bentuk #57):

- `ringkasanTarget.date` — **tanggal yang dinilai** (bukan lagi selalu
  tanggal target). Inilah tanggal yang wajib menjadi judul/fokus kartu.
- `ringkasanTarget.targetDiminta` (string) — tanggal yang diminta run.
- `ringkasanTarget.digeserKarena` — `"target_belum_berdata"` atau null.
- `ringkasanTarget.catatanTarget` — kalimat awam siap tampil atau null,
  mis. "Tanggal 3 Des 2026 belum mempunyai data yang diterbitkan Garmin,
  jadi yang dinilai adalah hari terakhir yang berdata dalam minggu yang
  sama: Rab, 2 Des 2026."
- `defaultCell` — kini `{date, weekday, block}`; `date` adalah tanggal
  sel bawaan (tanggal dinilai, atau tanggal berdata lebih awal dalam
  minggu yang sama). Sel bawaan selalu tanggal ringkasan atau lebih awal
  dalam minggu yang sama — tidak pernah hari lain sesudahnya.
- `malam.date` — selalu sama dengan `ringkasanTarget.date`; teks malam
  kini menyebut tanggalnya sendiri ("Malam Rab (2 Des 2026) …") kecuali
  bila menilai malam berjalan ("Malam ini …").
- Sel tanggal tanpa baris daily tidak pernah berstatus warna
  (ringan/sedang/berat/kemungkinan_tidak_dipakai); hanya `future`
  (blok belum mulai) atau `tidak_diketahui`, selalu dengan beban null.
- Field lama tetap: `weekStart`, `target`, `cells[].date`,
  `cells[].belumTerbitMenit/catatanTerbit` (D127-G, sudah dirender AG69).

## Perubahan yang diminta

1. **Skema parse (ambientStrain)**: terima field aditif baru —
   `ringkasanTarget.targetDiminta` (string, opsional),
   `ringkasanTarget.digeserKarena` (string|null, opsional),
   `ringkasanTarget.catatanTarget` (string|null, opsional),
   `defaultCell.date` (string, opsional untuk kompatibilitas snapshot
   lama). Snapshot lama tanpa field ini harus tetap lolos parse.
2. **Judul tanggal kartu mengikuti `ringkasanTarget.date`** — bukan
   `target` dan bukan tanggal perangkat. Pada keadaan #57 yang baru:
   judul menjadi **2 Des 2026** (bukan 3 Des), karena itulah tanggal
   yang dinilai ringkasan, malam, dan sel bawaan.
3. **Catatan pergeseran**: bila `catatanTarget` tidak null, tampilkan
   sebagai satu baris teks kecil sekunder tepat di bawah ringkasan
   (di atas/bersama area catatanTerbit yang sudah ada), kata per kata
   dari pipeline — jangan parafrase.
4. **Kepala kolom kisi memuat tanggal**: setiap kolom menampilkan label
   hari + tanggal dari `cells[].date` kolom itu (mis. "Rab" di atas
   angka "2"). Kolom milik `ringkasanTarget.date` diberi penanda visual
   yang sama kuatnya dengan penanda sel terpilih saat ini (garis/aksen),
   supaya pembaca selalu tahu kolom mana yang sedang dinilai ringkasan.
5. **Seleksi bawaan mengikuti `defaultCell.date` + `defaultCell.block`**
   persis. Dilarang memilih sel dari logika lokal mana pun (sel
   terberat, sel berwarna pertama, sel hari ini) bila `defaultCell`
   tersedia. Bila `defaultCell` null: pilih sel pertama pada
   `ringkasanTarget.date`. Bila `defaultCell.date` absen (snapshot
   lama): padankan `{weekday, block}` HANYA di dalam minggu
   `weekStart` blok itu, dan utamakan tanggal `ringkasanTarget.date`
   bila weekday-nya cocok.
6. **Panel rincian sel terpilih** menampilkan tanggal lengkap sel itu
   (mis. "Sel, 1 Des • Siang (11:00–14:00)") — bukan hanya nama hari —
   supaya hari milik angka yang dibaca tidak pernah ambigu.
7. **Keadaan tanpa data**: sel `future`/`tidak_diketahui` tetap netral
   (abu, tanpa warna status, tanpa tepi putus-putus dugaan) — perilaku
   AG69 dipertahankan; pastikan sel tanggal sesudah tanggal dinilai
   dalam minggu yang sama (yang kini bisa berstatus `tidak_diketahui`
   bila sudah lewat tanpa catatan) juga netral.

## Tes AG yang diminta

- Perbarui tes yang mengunci bentuk lama (AG22/AG23/AG69 dan tes parse
  terkait): ekspektasi `defaultCell` kini memuat `date`; judul kartu =
  `ringkasanTarget.date`.
- Tes baru (satu rangkaian, data fixture setara #57: target 3 Des belum
  berdata, minggu 30 Nov–6 Des, data 30 Nov–2 Des):
  (a) judul kartu "2 Des 2026"; (b) `catatanTarget` tampil utuh;
  (c) seleksi awal = sel pada `defaultCell.date`/`block` persis;
  (d) kepala kolom memuat tanggal per kolom dan kolom 2 Des bertanda
  sebagai tanggal dinilai; (e) panel rincian menyebut tanggal lengkap
  sel terpilih; (f) tidak ada sel berwarna pada kolom 3 Des.
- QA Mode Pengguna desktop + HP 390px atas kartu (alur: buka Tren &
  Aktivitas → kartu terbaca satu tanggal dari judul sampai rincian).

## Di luar lingkup brief ini

- Jangan mengubah ambang, label status, atau teks pipeline dari sisi
  Space; semua kata penilaian berasal dari blok.
- Jangan membangun ulang snapshot; blok baru tiba lewat sinkron manual
  resmi berikutnya (sesudah sinkron itu, verifikasi di aplikasi:
  judul 2 Des untuk run dini hari, atau tanggal berjalan bila run
  sesudah data tanggal itu terbit).
