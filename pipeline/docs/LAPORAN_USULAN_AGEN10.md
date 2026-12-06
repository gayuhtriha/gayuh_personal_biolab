# LAPORAN GELOMBANG — Pelaksanaan Usulan Agen ke-10 (081 + 082)

**Tanggal:** 2 Desember 2026 (±08:31–08:55 WIB)
**Persetujuan:** user, 2026-12-02 08:28 WIB (D93-G)
**Lingkup:** HANYA salinan Graph (`garmin_base_graph`). Produksi
tidak disentuh (hash berkas produksi identik di awal dan akhir
sesi ini). Space tidak disentuh gelombang ini — catatan
muat-ulangnya ada di Bagian 5.
**Keputusan:** D93-G (persetujuan), D94-G (rancangan 081),
D95-G (rancangan 082). Cadangan pra-bangun:
`garmin_base_graph_backup_usulan10_pre/`.

---

## 1) Ringkasan awam

Dua usulan agen AI Engineer & Insight dijalankan:

**Usulan 081 — seri rincian aktivitas disimpan permanen.**
Analisis sesudah olahraga punya bagian "zona detak" (sebagian
besar catatan detakmu selama olahraga itu berada di zona apa).
Kemarin bagian itu hanya bisa dihitung untuk 10 dari 32
olahraga, karena rincian detaknya hanya disimpan sementara
untuk 10 olahraga terbaru — olahraga lama "kehilangan"
rinciannya begitu keluar dari daftar terbaru, padahal sebagian
pernah diambil datanya. Sekarang:

- Setiap olahraga yang rinciannya diambil saat pembangunan
  data akan **disimpan permanen** di basis data, jadi tidak
  hilang lagi di masa depan.
- Rincian lama yang masih ada simpanannya di gudang data lokal
  **diisi kembali** dari simpanan itu saja — tidak ada data
  yang dikarang dan tidak ada pengambilan baru ke Garmin
  untuk melengkapi yang lama.
- Hasilnya: zona detak kini terisi untuk **11 dari 32**
  olahraga. Satu yang baru terisi adalah tenis 7 November
  2026. **21 olahraga sisanya tetap tanpa zona** — rincian
  detaknya memang tidak pernah tersimpan di mana pun di
  mesin ini (olahraga-olahraga tertua, 2 Oktober–6 November
  2026). Itu dinyatakan apa adanya; analisisnya tetap lengkap
  di bagian lain, hanya baris zona yang kosong dengan alasan
  tertulis seperti sebelumnya.

**Usulan 082 — fakta olahraga masuk bahan bacaan chat.**
Chat sekarang menerima ringkasan fakta analisis olahraga:
untuk 10 olahraga terbaru (seberapa berat bebannya dibanding
kebiasaanmu sendiri, labelnya, tidur dan variasi detak
malam sesudahnya, zona dominan) plus ringkasan per jenis
olahraga untuk seluruh riwayat. Jadi pertanyaan seperti
"bagaimana tenis terakhirku dibanding biasanya?" bisa dijawab
dari fakta yang sudah dihitung kode, bukan dari ingatan model.
Bahan bacaan chat bertambah dari 7.461 menjadi **7.838 satuan
baca (token)** — tetap di bawah anggaran 8.000 yang dijaga
tes, tanpa menaikkan anggaran dan tanpa memangkas bahan lain.
Pemeriksa angka jawaban juga diperbarui: klaim soal "beban
aktivitas" sekarang bisa ditelusuri ke data dan dikoreksi
bila melenceng (terbukti pada contoh di Bagian 4).

## 2) Angka sebelum / sesudah

| Hal | Sebelum | Sesudah |
|---|---|---|
| Aktivitas dengan zona detak | 10 dari 32 | **11 dari 32** |
| Seri rincian tersimpan permanen | 0 (hanya di snapshot) | **11 baris** di tabel baru |
| Konteks chat (token per pertanyaan) | 7.461 | **7.838** (anggaran 8.000) |
| Berkas chat_context.json | 26.133 byte | 27.453 byte |
| Tes pipeline | 117 | **121 (semua PASS)** |
| Snapshot | 634.720 byte | 642.422 byte |
| Status analisis | 31 lengkap, 1 sebagian | sama (tidak berubah) |

Yang tetap tanpa zona (21 aktivitas, 2 Okt–6 Nov 2026):
9 tenis, 8 lari, 2 bersepeda, 1 jalan kaki, 1 lari lintas
alam. Alasannya satu dan sama: payload rincian aktivitas itu
tidak pernah tersimpan di simpanan lokal (gudang raw hanya
pernah menyimpan rincian untuk 11 aktivitas — 10 yang terbaru
saat ini + tenis 7 Nov yang sempat masuk daftar terbaru pada
siklus sebelumnya lalu tergeser keluar).

Sumber seri yang tersimpan sesudah gelombang ini, terbaca di
tabel: 10 baris bersumber "build" (disimpan jalur baru saat
pembangunan data terakhir), 1 baris bersumber "raw-lokal"
(tenis 7 Nov, dari backfill). Sebelum pembangunan terakhir,
10 baris pertama sempat bersumber "snapshot" dari backfill —
jalur build menyegarkannya dengan seri yang sama persis.

## 3) Yang berubah (teknis, ringkas)

- `history_store.py` — tabel aditif `activity_series`
  (id aktivitas, seri JSON, jumlah titik, sumber, waktu) +
  fungsi simpan/muat. Seri kosong tidak pernah disimpan.
- `build_snapshot.py` — sesudah rincian diambil dan
  dibulatkan, seri disimpan permanen sebelum analisis
  dihitung; kegagalan simpan hanya peringatan.
- `analisis_pasca_olahraga.py` — seri tersimpan menjadi
  cadangan pengisi untuk aktivitas yang tidak ada di rincian
  snapshot run ini; seri snapshot selalu menang (zona yang
  sudah terbit tidak berubah nilainya).
- `activity_series_backfill.py` (baru, masuk daftar manifest
  kode ke-27) — pengisi satu kali dari snapshot terbit +
  payload mentah lokal; isi-saja dan bisa diulang tanpa
  menggandakan.
- `chat_context.py` — blok baru `analisisOlahraga`
  (10 aktivitas terbaru + ringkasan per jenis + aturan pakai).
- `cek_angka.py` — kata kunci baru "beban aktivitas / beban
  sesi / beban olahraga" dan pengindeksan nilai beban per
  tanggal dari blok konteks baru. Frasa "rasio beban" tetap
  berarti ACWR dan tidak tertukar.
- Tes baru T85–T88; tidak ada tes lama yang diubah.

## 4) Bukti kerja pemeriksa angka (contoh nyata)

- "Beban aktivitas tenis pada 24 November 2026 adalah
  129,1." → vonis **cocok** (tertulis di data: beban 129,1).
- "Beban aktivitas tenis pada 24 November 2026 adalah
  200,0." → vonis **melenceng**, teks final otomatis
  **dikoreksi menjadi 129,1**.

## 5) Catatan muat-ulang untuk Space (langkah berikutnya)

Integrasi Space adalah langkah terpisah sesudah laporan ini.
Yang perlu dimuat ulang Space dari salinan:

- `snapshot.json` baru (642.422 byte; Diagnostik akan
  menampilkan **121 tes**, sebelumnya 117; blok
  analisisPascaOlahraga kini memuat zona detak tenis
  7 Nov 2026 — halaman detail aktivitas itu akan menampilkan
  zona "sangat ringan" 43,2% dan alasan seri yang sebelumnya
  tampil kini hilang).
- `chat_context.json` baru (27.453 byte, 7.838 token) agar
  chat memakai blok `analisisOlahraga`; pemeriksa angka di
  Space (port TypeScript) perlu menyelaraskan dua hal kecil:
  kata kunci "beban aktivitas" dan pengindeksan kolom beban
  dari blok baru — kontraknya persis perilaku modul
  `cek_angka.py` versi ini (D95-G).

## 6) Langkah uji manual untuk user

1. Buka Space salinan sesudah muat-ulang (Bagian 5): buka
   detail aktivitas **tenis 7 November 2026** — bagian
   "Analisis sesudah olahraga" sekarang memuat kalimat zona
   ("Sebagian besar catatan detakmu … zona sangat ringan
   (43,2% dari catatan)") dan tidak ada lagi alasan "Rincian
   seri detak … tidak tersedia" untuk aktivitas ini.
2. Buka detail aktivitas lama lain, mis. lari awal Oktober —
   zona tetap kosong dengan alasan tertulis (itu yang jujur:
   rinciannya memang tidak tersimpan).
3. Di chat, tanyakan "bagaimana tenis terakhirku dibanding
   biasanya?" — jawaban seharusnya menyebut beban aktivitas
   166,4 untuk tenis 1 Des dengan label "jauh lebih berat
   dari biasanya" (nilai tengah sejenis 97,1 dari 14 kali
   sebelumnya), dan kartu Bukti menunjukkan angka itu
   diperiksa.
4. Diagnostik Space sesudah muat-ulang: 121 tes pipeline.

## 7) Batas jujur

- Backfill dibatasi simpanan lokal sesuai keputusan: 21
  aktivitas lama tidak dilengkapi. Satu-satunya jalan
  melengkapinya adalah mengambil ulang rincian dari Garmin —
  itu di luar mandat gelombang ini dan tidak dilakukan.
- Jalur simpan baru hanya menangkap aktivitas yang rinciannya
  memang diambil build (10 terbaru setiap pembangunan). Karena
  setiap aktivitas baru pasti masuk daftar terbaru pada
  pembangunan pertamanya, ke depan cakupan akan tumbuh
  sendiri; aktivitas lama yang tidak pernah masuk daftar
  selama pembangunan berjalan tidak akan tertangkap jalur ini.
- Ringkasan chat dibatasi 10 aktivitas terbaru per baris;
  pertanyaan soal beban aktivitas yang lebih lama dari itu
  tertelusur hanya bila nilainya kebetulan ada di indeks lain
  — pemeriksa akan melabelinya "tidak dapat dipastikan dari
  data", bukan mengarang.
- Cadangan pra-bangun terverifikasi identik (SHA gabungan
  b4722bfc…) untuk seluruh isi proyek **di luar folder
  `.staging/`**: folder goresan staging itu sedang aktif
  ditulis proses lain selama sesi ini (berkas payload kecil
  terus bertambah saat penyalinan), jadi salinan staging
  adalah potret sesaat yang tidak bisa identik — semua berkas
  keadaan (basis data, snapshot, kode, dokumen) terverifikasi
  identik.
- Regenerasi snapshot memakai pengambilan baca-saja helper
  seperti gelombang sebelumnya; isi tabel harian (62 baris)
  dan aktivitas (31 baris) terverifikasi identik sidiknya
  sebelum/sesudah, dan blok Beban di luar olahraga identik
  byte-per-byte.
