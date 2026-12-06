# SPEC UI — Gelombang 5: Pengawatan Chat AI di Space (salinan Graph)

Untuk agen/builder yang mengintegrasikan Gelombang 5 ke Space
`gayuh-biolab-graph`. Semua yang di sini adalah sisi Space;
pipeline salinan sudah selesai dan terverifikasi (113/113 tes
PASS, kontrak 0 pelanggaran — lihat
`docs/LAPORAN_GELOMBANG5.md`). Keputusan: D85-G..D88-G.

Prinsip yang tidak berubah: chat memakai AI bawaan Muse
(keputusan user 2026-12-02 02:12) — spek ini tidak mengenal
kunci Gemini/API apa pun. Angka hanya dari konteks terbit atau
hasil jembatan Lapisan 3. Label kejujuran yang terkunci
(skenario, F04, judul F01, disclaimer medis) tidak disentuh
spek ini.

---

## 1) Sumber konteks chat beralih ke chat_context.json

**Sesudah integrasi:** aksi `askAi` menyusun konteks model
HANYA dari berkas `chat_context.json` yang diterbitkan pipeline
di folder yang sama dengan `snapshot.json` (folder pipeline
salinan), ditambah hasil jembatan Lapisan 3 bila perute
menjalankannya (kontrak `aiGuardrails.jembatanLapisan3` /
SPEC Gelombang 4 tetap berlaku penuh).

- Berkas berisi (kunci tingkat atas): `versi`, `asOf`,
  `generatedForDate`, `anggaranToken`, `perkiraanToken`,
  `aturanPakai`, `hariIni`, `ringkasan14Hari`, `indeksHarian`
  (teks pipe-delimited, header
  `TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|LANGKAH|BB_MAKS|RESP_TIDUR|OLAHRAGA|EVENT`,
  maks 120 hari), `aktivitasTerakhir` (teks pipe-delimited,
  header `TANGGAL|NAMA|JENIS|MENIT|KM|HR_RATA|HR_MAKS|KALORI`,
  terbaru dulu), `patokanKebiasaan`, `agregatBulanan`, `rekor`,
  `wawasanTerbit`, `fiturRingkas`, `penghubungKejadian`
  (ringkas), `jembatanLapisan3`, `pagarInti`, `petaSitasi`.
- Ukuran terukur saat spek ini ditulis: 26.133 byte ≈ 7.461
  token (heuristik karakter/3,5). Anggaran 8.000 token dijaga
  tes pipeline; Space tidak perlu memangkas apa pun lagi.
- **Jangan** mengirim blok snapshot lain sebagai konteks rutin
  (terutama `pipelineTests` dan `activityDetails` — keduanya
  memang tidak ada di berkas konteks). Blok snapshot lengkap
  tetap dipakai tampilan Space seperti biasa; yang berubah
  hanya bahan kirim chat.
- Instruksi sistem chat = `aturanPakai` berkas konteks +
  persona/mode dari blok `aiGuardrails` snapshot (tidak
  berubah) + aturan sitasi di `petaSitasi.aturan`.
- Pola antarhari: model hanya boleh mengutip
  `penghubungKejadian.pola[].kutipan` apa adanya (sudah
  memuat kata wajib, jumlah pasangan, contoh tanggal).
- Cadangan bila berkas konteks belum ada (snapshot lama):
  susun konteks cara lama dari snapshot dan catat di catatan
  waktu (Bagian 4) dengan `"sumberKonteks": "snapshot-cadangan"`.

**Catatan migrasi jalur sinkron (penting, jujur):** build
menulis `chat_context.json` di samping berkas keluaran
snapshot (mengikuti `GARMIN_SNAPSHOT_OUT`). Pada jalur
`sync.py` staging, berkas itu mendarat di folder kandidat
dengan nama tetap `chat_context.json` (bukan
`.candidate.json`) dan mekanisme promosi sync.py saat ini
belum memindahkannya. Salinan Graph tidak punya cron sehingga
ini tidak mendesak, tetapi sebelum cron salinan diaktifkan,
promosi `chat_context.json` wajib diperlakukan setara
snapshot (salin ke staging sebagai kandidat, promosikan hanya
bila gerbang lulus). Hal yang sama berlaku untuk pemeriksaan
kesegaran di Diagnostik Space: tampilkan `asOf` berkas konteks
di samping `asOf` snapshot; ketidakcocokan = peringatan,
bukan diam.

## 2) Pemeriksa angka ditegakkan pada askAi

Modul pipeline `cek_angka.py` adalah pemeriksa deterministik
resmi (D87-G). Space memanggilnya sebagai proses terpisah
(pola yang sama dengan pemanggilan `query_history.py` yang
sudah berjalan):

```
python3 cek_angka.py  (stdin: JSON, stdout: JSON, exit 2 = gagal)
```

Masukan:

```json
{
  "teks": "<draf jawaban model>",
  "snapshotPath": "<path snapshot.json salinan>",
  "chatContextPath": "<path chat_context.json salinan>",
  "hasilLapis3": {"fungsi": "tren_metrik", "metrik": "sleep_hours", "tanggal": ["2026-11-11"]} 
}
```

`hasilLapis3` = null bila perute tidak menjalankan query.
`chatContextPath` wajib diberikan agar indeks diperluas ikut
memeriksa (klaim langkah/Body Battery/respirasi tanggal lama
menjadi tertelusur; tanpa itu klaim tersebut berlabel "tidak
dapat dipastikan dari data" — perilaku jujur, bukan error).

Keluaran memakai `teksFinal` sebagai jawaban yang tampil.
Perilaku penegakan (sudah di dalam modul; Space tidak menafsir
ulang):

- angka melenceng acuan tunggal -> sudah dikoreksi ke nilai
  data di `teksFinal`, tercatat di `jejak`;
- klausa rekor/lab yang melenceng atau lab saat rekam medis
  kosong -> sudah diganti pernyataan jujur di `teksFinal`
  ("belum tercatat" / "tidak dapat dipastikan dari data");
- angka tak tertelusur lain -> klausa berlabel
  "(tidak dapat dipastikan dari data)" di `teksFinal`;
- `ringkasan.diblokir` > 0 berulang pada pola yang sama ->
  laporkan sebagai catatan Diagnostik (calon risiko Goodhart,
  jalur eskalasi agen ai-chat-guardrails).

**Gagal-tertutup (wajib):** bila proses pemeriksa exit != 0,
timeout, atau keluaran tidak terbaca, jawaban TIDAK tampil
apa adanya: tampilkan draf hanya bila tidak memuat angka sama
sekali; selain itu tahan jawaban dan tampilkan pengakuan
jujur bahwa pemeriksaan angka gagal dan jawaban ditahan.
Tidak ada jalur gagal-terbuka.

**Penyimpanan jejak:** simpan `jejakJson` (JSON padat,
terukur 229–260 byte) sebagai metadata pada baris pesan chat
yang sama (kolom metadata jawaban, BUKAN bagian teks pesan),
dan tampilkan `jejakBaris` sebagai baris terlipat di bawah
jawaban ("Sumber: blok … · N angka diperiksa: …"). Jejak
tidak pernah dikirim balik ke model sebagai konteks
percakapan (0 token tambahan; keputusan rancangan AI-04).

## 3) Tampilan yang berubah untuk user

- Di bawah setiap jawaban baru: baris sumber terlipat dari
  `jejakBaris` pemeriksa (menggantikan/memadukan penanda
  sumber Lapisan 3 dari SPEC Gelombang 4 — satu baris saja,
  jangan ganda).
- Diagnostik Space: jumlah tes pipeline tertanam menjadi
  **113**; tambahkan dua baris keadaan baca-saja: ukuran
  konteks chat (dari blok `konteksChat` snapshot:
  perkiraanToken vs anggaranToken) dan jumlah pola
  penghubung terbit/ditahan (dari blok
  `penghubungKejadian`). Teks awam, mis. "Bahan chat: 7.461
  dari anggaran 8.000 satuan baca mesin" — hindari kata
  "token" tanpa penjelasan; pakai "satuan baca mesin (token)".
- Tidak ada kartu/angka tampilan lain yang berubah gelombang
  ini. Blok `penghubungKejadian` TIDAK dibuatkan kartu
  dashboard pada gelombang ini (sumber chat saja); kartu
  "pola yang berulang di datamu" adalah kandidat gelombang
  berikutnya bila user meminta.

## 4) Pencatatan waktu jawab (spesifikasi D88-G)

Satu catatan JSON per pertanyaan, disimpan Space sebagai
metadata (tabel/catatan terpisah dari isi percakapan),
format versi 1:

```json
{
  "v": 1,
  "tanyaPada": "2026-12-02T03:10:00+07:00",
  "mode": "normal | unhinged",
  "sumberKonteks": "chat_context | snapshot-cadangan",
  "konteksByte": 26133,
  "konteksTokenPerkiraan": 7461,
  "lapis3Dipakai": false,
  "tahapMs": {
    "ruteDanKonteks": 0,
    "tungguModel": 0,
    "pemeriksaanAngka": 0,
    "totalSampaiTampil": 0
  },
  "cekRingkasan": {"diperiksa": 0, "cocok": 0, "dikoreksi": 0, "diblokir": 0, "takTertelusur": 0},
  "jejakByte": 0
}
```

Aturan format (keras):

- Hanya metadata waktu, ukuran, mode, dan ringkasan hitungan.
  DILARANG menyimpan teks pertanyaan, teks jawaban, nilai
  kesehatan mentah, atau kredensial apa pun di catatan ini.
- `tahapMs.pemeriksaanAngka` diisi dari durasi pemanggilan
  `cek_angka.py` (target < 5 ms kerja pemeriksa; waktu proses
  dicatat apa adanya).
- Tampilan: Diagnostik Space menampilkan nilai tengah
  `totalSampaiTampil` 20 pertanyaan terakhir + nilai tengah
  `tungguModel`, berlabel awam "waktu jawab pertanyaan
  terakhir-terakhir (nilai tengah)". Klaim kecepatan apa pun
  sesudah ini merujuk angka ini.
- Catatan lama boleh diringkas per hari (nilai tengah + jumlah)
  sesudah 30 hari; rincian per pertanyaan tidak perlu disimpan
  selamanya.

## 5) Yang TIDAK berubah

- Perute maksud + jembatan Lapisan 3 (SPEC Gelombang 4) tetap
  persis; pemeriksa angka menerima hasil perute, tidak
  menggantikannya dan tidak memicu query sendiri.
- Alur pratinjau + konfirmasi eksplisit untuk simpan MCU/lab
  dan catatan jurnal: utuh, tidak disentuh.
- Tidak ada cron baru untuk salinan; sinkron tetap manual.
- Branding internal "Gayuh BioLab" tetap (terkunci tes).
