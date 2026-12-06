# SPEC — Analisis AI Pasca-Olahraga & Siklus Analisis Agen AI Engineer & Insight

**Tanggal:** 2 Desember 2026 (WIB)
**Wilayah:** hanya salinan Gayuh BioLab Graph (`~/workspace/garmin_base_graph/`).
Produksi lama tidak disentuh oleh spek ini.
**Keputusan terkait:** D89-G (pemicu sinkron manual), D90-G (pemicu
peristiwa + taksonomi), D91-G (pembentukan agen ke-10), D92-G (fitur ini).
**Agen pemilik usulan:** `ai-engineer-insight` (Agen AI Engineer & Insight).
**Modul pelaksana (milik wilayah computation):** `analisis_pasca_olahraga.py`.
**Blok snapshot:** `analisisPascaOlahraga` (aditif-opsional, schemaVersion
tetap 7).

Dokumen ini adalah spek fitur unggulan pertama agen ke-10: setiap
aktivitas olahraga yang tercatat mendapat analisisnya sendiri, dihitung
kode dari data user, dan siklus analisis agen berjalan pada pemicu yang
diputuskan user — bukan pada jadwal jam.

---

## 1. Pemicu siklus analisis (D89-G + D90-G)

Siklus analisis agen `ai-engineer-insight` berjalan bila salah satu
pemicu berikut terjadi:

1. **Sinkron manual selesai** di salinan ini (keputusan user 2026-12-02
   07:43 WIB: "Ya analisis setiap sinkron manual"). Salinan ini tetap
   TANPA cron — keputusan ini tidak mengaktifkan jadwal apa pun.
2. **Peristiwa** pada taksonomi Bagian 6 terdeteksi saat data dibaca
   siklus (keputusan user 2026-12-02 07:43 WIB: "Atau peristiwa").

Setiap pemicu menjalankan siklus penuh:

1. Aktivitas baru sejak analisis terakhir → Analisis Pasca-Olahraga
   untuk aktivitas itu (Bagian 2–5).
2. Hari data baru → pemindaian deviasi & pola (penanda deviasi F01 dan
   blok penghubung kejadian dihitung ulang sebagai bagian dari build
   yang sama; yang lolos ambang adalah yang terbit).
3. Peristiwa baru pada taksonomi → catatan analisis per peristiwa
   (Bagian 6).
4. Temuan yang lolos ambang bukti diterbitkan ke blok snapshot
   `analisisPascaOlahraga`; ringkasannya dilaporkan di chat oleh agen
   utama.

**Aturan gerbang (keras):** analisis adalah bagian dari snapshot
kandidat. Bila sinkron manual GAGAL di gerbang (skema / tes /
manifest), kandidat masuk `blocked/`, snapshot baik terakhir tetap
terbit, dan analisis untuk data yang belum lolos gerbang itu TIDAK
pernah tampil ke user. Penanda analisis (Bagian 5) hanya maju bersama
snapshot yang benar-benar terbit: berkas penanda ditulis mengikuti
lokasi keluaran snapshot (staging saat jalur sync; folder salinan
saat build manual), sehingga penanda kandidat yang terblokir tidak
mengotori penanda terbit.

**Kejujuran mekanisme pemicu:** tidak ada runtime agen live dan tidak
ada cron di salinan ini. "Setiap sinkron manual" berarti analisis
dihitung ulang sebagai bagian dari build snapshot yang mengikuti
sinkron itu. Peristiwa yang terjadi di luar sinkron (misalnya user
menyimpan jurnal atau catatan lab di Space) TIDAK dianalisis
seketika — ia dianalisis pada siklus berikutnya yang tersedia
(sinkron manual berikutnya atau saat tim berjalan). Spek ini tidak
menjanjikan analisis seketika yang runtime-nya tidak ada.

---

## 2. Masukan (semua dari data tersimpan, tidak ada tarikan baru)

| Masukan | Sumber | Isi yang dipakai |
|---|---|---|
| Aktivitas | tabel `activities` di `history.db` (yang tidak terhapus di Garmin) | id, nama, jenis, jam mulai, jarak, durasi, kalori, detak rata-rata & maksimum, kecepatan rata-rata, naik/turun elevasi |
| Rincian aktivitas | blok `activityDetails` snapshot run yang sama (10 aktivitas terbaru) | seri detak selama aktivitas (untuk bagian zona detak), efek latihan Garmin bila ada |
| Hari sekitar | tabel `daily` di `history.db` | tidur, HRV, detak istirahat, Body Battery, stres, langkah — hari aktivitas (D), malam sesudahnya & esok hari (D+1, semantik sama dengan `penghubung_kejadian.py`) |
| Kebiasaan sendiri | seluruh riwayat aktivitas & harian yang sama | nilai tengah beban semua aktivitas, nilai tengah per jenis olahraga, penanda deviasi F01 (`wave1_features.penanda_harian`) |
| Pola antarhari terbit | blok `penghubungKejadian` snapshot run yang sama | HANYA pola yang sudah lolos ambang bukti blok itu; dikutip apa adanya |
| Konteks peristiwa | tabel `life_events`, tabel `health_records`, blok `layers.allTimeRecords` | untuk taksonomi peristiwa Bagian 6 |
| Kalibrasi | `config.json` salinan (config v8) | detak maksimum pribadi 195, batas detak menyimpang 200 — TIDAK diubah spek ini |

Aktivitas yang hanya ada di blok snapshot tetapi belum tersimpan di
tabel `activities` (kasus yang diketahui: tenis 1 Des 2026) ikut
dianalisis dari baris blok `activities` snapshot, ditandai
`sumberData: "blok snapshot (belum tersimpan di basis data)"` —
mengikuti cara `chat_context.py` menutup celah yang sama.

## 3. Fakta yang dihitung kode (per aktivitas)

Semua angka di bawah dihitung modul dari masukan Bagian 2. Tidak ada
angka yang berasal dari model bahasa.

1. **Ringkasan aktivitas:** durasi (menit), jarak (km, bila ada),
   detak rata-rata & maksimum, kalori, naik elevasi (bila ada),
   kecepatan/pace rata-rata untuk jenis berbasis jarak, dan **beban
   aktivitas** dengan rumus beban proyek yang sama seperti blok
   strain (durasi × detak relatif terhadap detak maksimum pribadi;
   basis linear sesuai D76-G; detak di atas batas menyimpang dijepit
   sesuai D80-G).
2. **Intensitas dibanding kebiasaan sendiri:** beban aktivitas ini
   dibandingkan dengan nilai tengah beban SEMUA aktivitas user dan
   nilai tengah beban JENIS YANG SAMA. Label relatif lima tingkat:
   jauh lebih ringan / lebih ringan / seperti / lebih berat / jauh
   lebih berat "dari biasanya" (ambang rasio 0,50 / 0,85 / 1,15 /
   1,60 terhadap nilai tengah pembanding; per jenis hanya bila
   sedikitnya 3 aktivitas sejenis lain punya beban).
3. **Perbandingan dengan aktivitas sejenis sebelumnya:** jumlah
   aktivitas sejenis sebelum aktivitas ini; nilai tengah durasi,
   beban, dan detak rata-ratanya; selisih aktivitas ini terhadap
   nilai tengah itu; dan penanda rekor internal jenis (durasi
   terlama / beban terberat sejauh ini untuk jenis itu, termasuk
   aktivitas ini). Aktivitas sejenis pertama yang tercatat
   dinyatakan apa adanya sebagai fakta ("yang pertama tercatat"),
   bukan sebagai kekurangan.
4. **Bagian zona detak** (hanya bila seri detak rincian tersedia,
   sedikitnya 30 titik catatan): bagian catatan detak pada lima
   zona berbasis persen detak maksimum pribadi (<60%, 60–70%,
   70–80%, 80–90%, ≥90%), diberi label awam (sangat ringan, ringan,
   sedang, berat, sangat berat) dan dinyatakan jujur sebagai
   "bagian dari catatan detak selama aktivitas", bukan menit pasti.
5. **Kaitan teramati malam berikut & esok hari (fakta satu kasus,
   BUKAN pola):** durasi tidur dan HRV pada baris hari D+1, detak
   istirahat dan Body Battery tertinggi pada D+1. Ditulis sebagai
   fakta malam itu saja ("Malam sesudahnya kamu tidur 4,4 jam…"),
   tanpa bahasa sebab-akibat.
6. **Rujukan pola antarhari (hanya yang lolos ambang):** bila total
   olahraga hari itu ≥ 90 menit (definisi hari berat yang sama
   dengan blok penghubung) dan blok `penghubungKejadian` menerbitkan
   pola terkait (P3a/P3b/P3c, atau P3d/P3e/P3f untuk hari tenis),
   kutipan pola itu dilampirkan APA ADANYA — memuat kata wajib
   "pola yang berulang di datamu", jumlah pasangan, dan contoh
   tanggal. Pola yang ditahan blok penghubung TIDAK pernah dirujuk.

## 4. Status kecukupan data (jujur, per aktivitas)

| Status | Syarat | Yang tampil |
|---|---|---|
| `lengkap` | beban terhitung (durasi + detak ada) DAN data D+1 tersedia | semua kelompok fakta Bagian 3 yang datanya ada |
| `sebagian` | beban terhitung, tetapi data D+1 belum ada; ATAU beban tidak terhitung tetapi ringkasan dasar ada | fakta yang ada saja + `alasanStatus` tertulis (mis. "data malam sesudahnya belum tercatat") |
| `belumCukup` | durasi kosong/nol DAN tidak ada detak sama sekali | hanya identitas aktivitas + kalimat jujur "Data aktivitas ini belum cukup untuk dianalisis." |

Status dan alasannya diterbitkan di blok agar tampilan tidak perlu
menebak.

## 5. Penanda analisis (deterministik, dihitung kode)

Penanda adalah catatan "sudah dianalisis sampai mana", dihitung dari
isi data — bukan ingatan model:

```json
{
  "versi": 1,
  "asOf": "<asOf snapshot terbit>",
  "aktivitasIds": ["<id aktivitas teranalisis, terurut>"],
  "hariTerpindaiSampai": "<tanggal harian terakhir yang terpindai>",
  "peristiwaKunci": ["<kunci peristiwa teranalisis, terurut>"]
}
```

- Penanda yang sama diterbitkan di dalam blok snapshot
  (`analisisPascaOlahraga.penanda`) DAN ditulis sebagai berkas
  `penanda_analisis.json` mengikuti lokasi keluaran snapshot.
- Fungsi murni `target_baru(penanda_lama, penanda_kini)` menghitung
  selisihnya: aktivitas / hari / peristiwa yang BARU pada siklus
  ini. Jalan ulang tanpa data baru → target kosong (tidak ada
  analisis baru, tidak ada duplikat).
- Penanda hanya boleh maju: setiap daftar pada penanda kini wajib
  memuat seluruh isi penanda lama (monoton); pelanggaran monoton
  adalah kegagalan hitung, bukan diteruskan diam-diam.
- Siklus pertama (belum ada penanda): seluruh riwayat dianggap baru
  — dinyatakan jujur di laporan siklus itu sebagai analisis
  menyeluruh pertama, bukan disamarkan sebagai analisis rutin.

## 6. Taksonomi peristiwa (D90-G) — deterministik dari struktur data

Kunci peristiwa stabil dan dihitung dari isi baris data, sehingga
peristiwa yang sama tidak pernah teranalisis dua kali dan tidak
ada yang terlewat di antara dua siklus.

| Jenis | Definisi kode (ambang tertulis, bukan kesan) | Kunci penanda | Analisis yang dijalankan |
|---|---|---|---|
| `aktivitas-baru` | id aktivitas belum ada di penanda | `aktivitas:<id>` (lewat daftar `aktivitasIds`) | Analisis Pasca-Olahraga penuh (Bagian 3) |
| `jurnal-baru` | baris baru di `life_events` | `jurnal:<id baris>` | Konteks hari sekitar: fakta harian pada tanggal peristiwa dan rata-rata 3 hari sebelum/sesudah (tidur, HRV, detak istirahat, stres) dari tabel `daily`; untuk tipe "sakit", hari itu juga sudah dikeluarkan dari patokan kebiasaan oleh aturan baseline yang berlaku — dinyatakan apa adanya |
| `lab-baru` | baris baru di `health_records` | `lab:<id baris>` | Perubahan terhadap catatan sebelumnya untuk parameter yang sama: nilai lama, nilai baru, selisih, dan jarak terhadap rentang rujukan yang tersimpan di baris itu sendiri. Tanpa penilaian medis |
| `rekor-baru` | entri `layers.allTimeRecords` (label + tanggal) belum ada di penanda | `rekor:<label>:<tanggal>` | Catatan wawasan singkat: rekor apa, nilainya, tanggalnya |
| `deviasi-aktif` | penanda deviasi F01 `aktif` pada suatu tanggal (dihitung `wave1_features.penanda_harian` dengan saringan kelayakan yang sama dengan baseline) | `deviasi:<tanggal>` | Ringkasan sinyal yang memburuk pada tanggal itu (nama sinyal + nilainya), mengikuti kalimat hitungan sebenarnya (D78-G) |
| `tidur-ekstrem` | durasi tidur malam tercatat < 4,0 jam (ambang tertulis di dokumen agen; malam kosong TIDAK dihitung ekstrem) | `tidur-ekstrem:<tanggal>` | Fakta malam itu (durasi, HRV) + fakta esok harinya (detak istirahat, Body Battery tertinggi) |
| `pola-baru` | id pola pada blok `penghubungKejadian` belum ada di penanda | `pola:<id pola>` | Catatan bahwa pola antarhari baru lolos ambang bukti, dengan kutipan pola apa adanya |

Blok snapshot menerbitkan ringkasan peristiwa per jenis (jumlah
total + sampai 3 contoh terbaru beserta faktanya), bukan seluruh
riwayat mentah, agar blok tetap ramping. Kejujuran mekanisme
Bagian 1 berlaku penuh: peristiwa di luar sinkron dianalisis pada
siklus berikutnya yang tersedia.

## 7. Aturan narasi (lantai faktual sama dengan chat — A7)

1. **Mekanisme, dinyatakan apa adanya:** pipeline Python bersifat
   deterministik. Narasi analisis DISUSUN DARI TEMPLAT berbasis
   fakta terhitung di modul — TIDAK ada panggilan model bahasa live
   di dalam pipeline, dan spek ini tidak berpura-pura ada. Teks
   narasi adalah susunan kalimat templat yang angkanya seluruhnya
   berasal dari fakta Bagian 3. Bila suatu saat user menginginkan
   narasi model live, itu keputusan terpisah (DECISION_NEEDED) dan
   wajib tetap melewati pemeriksa angka Gelombang 5.
2. Bahasa Indonesia awam; jargon hanya boleh muncul dengan
   penjelasan awam di kalimat yang sama.
3. Tanpa diagnosis medis, tanpa nama penyakit, tanpa anjuran
   pengobatan. Anjuran umum gaya hidup/latihan hanya dalam batas
   yang sama dengan guardrails chat.
4. Tanpa angka karangan: setiap angka di narasi wajib ada di fakta
   terhitung aktivitas itu (dijaga tes: angka narasi ⊆ angka fakta).
5. Kaitan malam berikut ditulis sebagai fakta satu kasus; klaim
   pola hanya boleh mengutip pola terbit blok penghubung apa
   adanya (kata wajib + jumlah pasangan + contoh tanggal).
6. Format angka Indonesia (ribuan titik, desimal koma), zona waktu
   Asia/Jakarta, 0 emoji (A8).

## 8. Bentuk blok snapshot `analisisPascaOlahraga` (aditif-opsional)

```json
{
  "versi": 1,
  "sumber": "Dihitung kode dari history.db …",
  "mekanisme": "deterministik-templat (tanpa panggilan model live)",
  "aturanPakai": "…",
  "penanda": { "...": "Bagian 5" },
  "ringkasan": {"jumlahAktivitas": 0, "lengkap": 0, "sebagian": 0, "belumCukup": 0},
  "perAktivitas": {
    "<id>": {
      "id": 0, "nama": "...", "jenis": "...", "kategoriLabel": "...",
      "tanggal": "YYYY-MM-DD", "jamMulai": "HH:MM",
      "sumberData": "basis data | blok snapshot (belum tersimpan di basis data)",
      "status": "lengkap | sebagian | belumCukup",
      "alasanStatus": ["..."],
      "fakta": { "ringkasan": {}, "intensitas": {}, "perbandinganSejenis": {},
                 "zonaDetak": {}, "malamBerikut": {}, "esokHari": {} },
      "polaRujukan": [{"id": "P3a", "kutipan": "..."}],
      "narasi": "..."
    }
  },
  "peristiwa": {
    "jumlahTotal": 0,
    "perJenis": {"<jenis>": {"jumlah": 0, "terbaru": [{"kunci": "...", "tanggal": "...", "fakta": {}}]}},
    "catatanKejujuran": "Peristiwa yang terjadi di luar sinkron dianalisis pada siklus berikutnya yang tersedia …"
  }
}
```

Kontrak skema (`schema_contract.py`) memvalidasi blok ini secara
aditif-opsional dengan pola yang sama seperti blok Gelombang 5:
blok lama tanpa blok ini tetap sah; bila blok ada, bentuk &
konsistensi hitungannya (ringkasan = jumlah per status; penanda
konsisten dengan isi) wajib sah, status wajib salah satu dari tiga
nilai sah, dan narasi tidak boleh memuat kata terlarang medis.

## 9. Tempat tampil di Space (bagian integrasi UI)

- **Halaman detail aktivitas** (tampilan yang sudah ada untuk
  aktivitas yang bisa diklik): satu bagian baru berjudul
  **"Analisis sesudah olahraga"** di bawah rincian aktivitas,
  membaca `analisisPascaOlahraga.perAktivitas[<id aktivitas>]`
  dari snapshot terbit.
- Isi tampil: narasi (teks utama), lalu fakta kunci sebagai baris
  ringkas (label intensitas relatif, perbandingan sejenis, fakta
  malam berikut), lalu kutipan pola rujukan bila ada — dengan kata
  wajibnya utuh.
- Status `sebagian`: tampil dengan keterangan alasannya. Status
  `belumCukup`: tampil kalimat jujurnya, bukan bagian kosong.
- Aktivitas tanpa entri di blok (snapshot lama): bagian tidak
  tampil sama sekali — tidak ada teks pengganti karangan.
- Integrasi UI dikerjakan sebagai langkah Space terpisah mengikuti
  pola gelombang sebelumnya (spek ini adalah kontraknya); gelombang
  pembangunan pipeline ini tidak mengubah Space.

## 10. Tes baru (berlanjut dari T81)

| Tes | Yang dijaga |
|---|---|
| T81 | Penanda & target: `target_baru` hanya memuat data baru; jalan ulang tanpa data baru = target kosong; penanda monoton maju; berkas penanda konsisten dengan blok |
| T82 | Fakta aktivitas pada basis data fixture: beban & label intensitas, perbandingan sejenis (termasuk aktivitas pertama sejenis), status `lengkap`/`sebagian`/`belumCukup` + alasannya |
| T83 | Taksonomi peristiwa pada fixture: jurnal baru, lab baru (dengan selisih vs sebelumnya), rekor, deviasi aktif, tidur ekstrem, pola — kunci stabil & dedup oleh penanda |
| T84 | Integrasi snapshot: blok payload identik dengan hitung ulang; kontrak skema 0 pelanggaran untuk blok ini; angka narasi ⊆ angka fakta; kata terlarang medis absen dari semua narasi |

Semua tes baru kelas "peringatan", mengikuti konvensi suite. Tes
lama tidak diubah dan tidak dilemahkan.

## 11. Batas jujur spek ini

- Analisis hanya sebaik data tersimpan: aktivitas tanpa detak
  tidak punya beban; rincian seri hanya tersedia untuk aktivitas
  terbaru di blok snapshot; malam tanpa catatan tidur tidak
  diisi karangan.
- Perbandingan "sejenis" memakai jenis Garmin apa adanya; dua
  aktivitas bernama sama tetapi jenis berbeda tidak dicampur.
- Siklus pertama menganalisis seluruh riwayat (31 aktivitas
  tersimpan + yang hanya ada di blok snapshot) — itu analisis
  menyeluruh pertama, dinyatakan terbuka.
- Runtime live, cron, dan tabel pesan persisten tetap fase
  berikutnya atas keputusan user; spek ini tidak mengubah status
  itu.
