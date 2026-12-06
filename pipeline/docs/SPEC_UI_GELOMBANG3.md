# SPEC UI — Gelombang 3: Kartu "Beban di luar olahraga"

Untuk agen utama / builder Space pada langkah integrasi UI sesudah Gelombang 3.
Sumber data: blok `ambientStrain` pada `snapshot.json` salinan — bentuknya
SUDAH berubah total dari cara lama (keputusan D69-G/D73-G). UI lama yang
membaca field cara lama pada blok ini HARUS diganti mengikuti spek ini;
tidak ada field cara lama yang dipertahankan di dalam blok ini.

Prinsip tampilan (sesuai arahan bahasa user 02:00 WIB + D71-G):

- Nama kartu: **Beban di luar olahraga**. Jangan pernah menyebutnya
  "stres" atau "Ambient Strain" di tampilan.
- Warna selalu berarti **dibanding kebiasaanmu sendiri** — keterangan ini
  wajib tampil di kartu, bukan hanya di tooltip.
- Keterangan cakupan selalu tampil: penilaian hanya dari waktu yang
  teramati. Waktu tak teramati = **tidak diketahui**, tampil abu-abu
  jujur, tidak diberi warna beban.
- Kartu ramping: judul + satu baris ringkas + angka kunci menonjol;
  rincian per bagian hari dan keterangan malam di dalam expander.
- UI tidak menghitung ulang apa pun — semua angka dan teks di bawah
  sudah tersedia di blok; tampilkan apa adanya.

## 1. Perubahan field blok `ambientStrain` (persis)

Blok baru (versi skema snapshot tetap 7):

```
{
  "versi": "cara-baru-1",
  "namaTampilan": "Beban di luar olahraga",
  "weekStart": "YYYY-MM-DD",
  "target": "YYYY-MM-DD",
  "blocks": [ {id, label, range} x3 ],        // pagi 06:00-11:00, siang 11:00-14:00, sore 14:00-17:30
  "cells": [ 21 sel ],                        // 7 hari x 3 blok
  "defaultCell": { "weekday": n, "block": "pagi|siang|sore" },
  "ringkasanTarget": { ... },                 // ringkasan hari target
  "malam": { ... },                           // keterangan pola pakai malam hari target
  "kalibrasi": { "hariPembandingPerBlok": {...}, "catatan": "..." },
  "aiInsight": "..."
}
```

Hilang dari blok (cara lama, jangan dicari lagi): `generatedAt`,
`coverage`, `legend`, `thresholds`, dan pada sel: `deltaBB`,
`drainPerHour`, `deltaHR`, `stressAvg`, `stressN`, `bbDropPerHour`,
`observedMinutes`, `maxGapMinutes`, `floorDepleted`, `color`,
`drainPoints`, `dayType`, `dayTypeLabel`. Penurunan baterai TIDAK lagi
dipakai di mana pun pada kartu ini.

Sel terukur sekarang membawa: `status`, `statusLabel`, `beban`,
`cakupan` (0-1), `menitTeramati`, `menitTidakDiketahui`,
`menitDugaanAktivitas`, `activities`. Sel `excluded` hanya membawa
`activities` (hari latihan terpusat — perilaku sama seperti dulu).
Status sel yang mungkin: `future`, `excluded`, `ringan`, `sedang`,
`berat`, `tidak_diketahui`, `kemungkinan_tidak_dipakai`.

## 2. Tampilan kartu (mode ringkas — yang pertama terlihat)

Judul kartu (persis): **Beban di luar olahraga**

Baris ringkas memakai `ringkasanTarget` hari target:

- Angka/label kunci menonjol: `ringkasanTarget.statusLabel`.
  Nilai persis yang mungkin tampil:
  - `Ringan — seperti biasanya`
  - `Tingkat sedang — lebih berat dari biasanya`
  - `Berat — jauh lebih berat dari biasanya`
  - `Tidak diketahui — data hari ini belum cukup untuk dinilai`
  - `Kemungkinan tidak dipakai`
- Baris keterangan cakupan (persis dari `ringkasanTarget.teksCakupan`,
  contoh nyata hari target saat spek ini ditulis):
  `Dinilai dari 10 jam 10 menit yang teramati; 1 jam 20 menit tidak diketahui dan tidak ikut dinilai.`
- Bila `ringkasanTarget.menitDugaanAktivitas` > 0, tambahkan satu baris:
  `Ada dugaan aktivitas yang tidak tercatat selama {X} — tidak ikut dinilai sebagai beban biasa.`
  dengan {X} format durasi yang sama (mis. `3 jam 2 menit`). Kata
  "dugaan" wajib ada — ini penanda pola detak, bukan fakta.
- Keterangan perbandingan (persis dari `kalibrasi.catatan`, tampil kecil
  di bawah keterangan cakupan):
  `Warna dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama, dari hari-hari yang cukup teramati.`

Pemetaan warna status (konsisten dengan kartu lain):
`ringan` = hijau, `sedang` = kuning, `berat` = merah,
`tidak_diketahui` = abu-abu, `kemungkinan_tidak_dipakai` = abu-abu
dengan garis tepi putus-putus (dibedakan dari tidak diketahui),
`excluded` = pola lama hari latihan, `future` = kosong pudar.

## 3. Expander rincian

- Grid minggu seperti sebelumnya (7 hari x 3 bagian: Pagi 06:00–11:00,
  Siang 11:00–14:00, Sore 14:00–17:30) dari `cells` + `blocks`; sel
  terpilih awal dari `defaultCell` (penunjuk {weekday, block} — bentuk
  sama seperti cara lama).
- Detail sel terpilih menampilkan: `statusLabel`, `beban` (satu desimal,
  format Indonesia), baris cakupan dari menit-menitnya:
  `Teramati {menitTeramati} menit dari {total} menit bagian ini; {menitTidakDiketahui} menit tidak diketahui.`
  dan bila `menitDugaanAktivitas` > 0 baris dugaan seperti di atas.
- Sel `tidak_diketahui`: tampilkan teks persis
  `Belum cukup teramati untuk dinilai.` — tanpa angka beban.
- Sel `kemungkinan_tidak_dipakai`: tampilkan teks persis
  `Kemungkinan jam tidak dipakai pada bagian ini.`

## 4. Keterangan malam (di dalam expander, di bawah grid)

Bagian malam BUKAN baris grid keempat dan TIDAK diberi warna beban.
Tampilkan sebagai satu blok keterangan berjudul persis: **Malam (17:30–22:30) — pola pakai**

- Teks utama: `malam.teks` apa adanya. Contoh nyata:
  `Malam ini jam teramati 3 jam 48 menit. Bagian malam tidak diberi nilai beban — penilaian utama hanya sampai pukul 17:30.`
- Bentuk lain yang mungkin:
  - status `kemungkinan_tidak_dipakai`:
    `Malam ini jam kemungkinan tidak dipakai — sesuai pola biasa: jam dipakai saat kerja dan saat tidur, malam setelah pulang kerja biasanya dilepas.`
  - status `tidak_diketahui`:
    `Malam ini datanya belum cukup untuk menyimpulkan pola pakai.`
- Bila `malam.menitDugaanAktivitas` > 0, tambahkan baris:
  `Ada dugaan aktivitas yang tidak tercatat selama {X} pada malam ini.`
  (contoh nyata hari target: 182 menit -> `3 jam 2 menit`).

## 5. Konteks AI (sudah otomatis)

Teks `aiInsight` blok ini sudah berbunyi dengan nama dan makna baru
(dibangun dari ringkasan + bagian terberat minggu berjalan); router AI
membacanya apa adanya. Tidak ada perubahan yang dibutuhkan di UI untuk
ini, tetapi pastikan tidak ada teks UI statis lain yang masih menyebut
kartu ini "Ambient Strain" atau menjelaskan warna sebagai ambang stres.

## 6. Yang TIDAK boleh dilakukan UI

- Menghitung ulang beban/warna dari data mentah snapshot lain.
- Menampilkan angka penurunan baterai pada kartu ini (sudah tidak
  diterbitkan dan memang bukan penentu warna lagi).
- Mengubah status `tidak_diketahui` menjadi warna beban apa pun, atau
  menyembunyikannya dari grid (kejujuran data adalah fitur).
- Menyebut dugaan aktivitas sebagai aktivitas yang pasti terjadi.
