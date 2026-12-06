# Audit Sinkron Manual & Ambient Hari Berjalan — 2026-12-02

Pemicu: dua keluhan user 2026-12-02 23:04 WIB dengan bukti tangkapan layar.
Ruang lingkup: salinan Gayuh BioLab Graph (`garmin_base_graph`) + Space
`gayuh-biolab-graph`. Produksi tidak disentuh. Diagnosis awal read-only;
perbaikan hanya untuk cacat yang terbukti kecil/aman/terukur sesuai
perluasan mandat 23:07 (lihat Bagian 5). Tidak ada sinkron penuh yang
dijalankan sebagai alat diagnosis; satu-satunya panggilan Garmin di luar
sinkron adalah satu uji baca `dailyHeartRate` 2026-12-02 pukul 23:10 WIB
(tanpa `GARMIN_RAW_DIR`, tidak terekam, tidak menulis apa pun).

## Metode & skill yang dipakai (sesuai bidangnya)

| Langkah | Skill | Peruntukan |
|---|---|---|
| Perburuan kegagalan diam pada umpan balik & ingest sinkron | **silent-failure-hunter** (pr-review-toolkit, terpasang D123-G) | pola: kesalahan tertelan, status tidak tertulis/tidak terbaca, selesai tanpa catatan |
| Perbaikan kode jalur sinkron | **code-simplification** (terpasang D123-G) | disiplin satu perubahan + jalankan tes + perilaku sukses identik |
| Iterasi perbaikan kecil | **egm-lite** | perubahan kecil terverifikasi, tanpa arsitektur baru |
| Tinjau kesimpulan sebelum final | **egm-review** (gaya Goldfish) | peninjau konteks segar hanya membaca dokumen ini + sumber yang dirujuk |

Kepatuhan aturan peruntukan skill (user, 2026-12-02 23:12): audit ini
adalah audit pipeline/workflow — **unslop TIDAK dipakai di sini** (itu
skill tampilan antarmuka). Temuan sisi UI pada Bagian 4 adalah hasil
pembacaan DATA-PLAN + kode action Space, bukan klaim metode unslop.

### Tinjau kesesuaian skill (aturan user 2026-12-02 23:18)

| Skill | Dipakai untuk | Vonis kesesuaian |
|---|---|---|
| silent-failure-hunter | memburu kesalahan tertelan & umpan balik hilang | **Cocok.** Memang bidangnya: pola soft-fail tertelan, status tak terbaca, dan pengiriman tanpa catatan adalah tiga temuan utamanya. Catatan jujur: contoh-contoh di dokumen skill berorientasi TypeScript/PR; prinsip auditnya yang dipakai, dan adaptasi konteks Python sudah tercatat sejak adopsi D123-G. |
| code-simplification | disiplin perbaikan `ingest_hr_window` | **Cocok, dengan catatan.** Disiplinnya (satu perubahan, perilaku sukses identik, jalankan tes) persis protokol perbaikan ini. Catatan: perubahan ini perbaikan ketahanan, bukan penyederhanaan kosmetik — prinsip "perilaku identik" diterapkan pada jalur sukses (terbukti: upsert baris yang sama), sedangkan jalur gagal memang SENGAJA diubah. |
| egm-lite | menjaga ukuran iterasi tetap kecil & aman | **Cukup cocok — sebagian tumpang tindih.** Perannya nyata (membatasi perbaikan pada satu fungsi, menolak perubahan arsitektur), tetapi sebagian besar nilainya tumpang tindih dengan disiplin code-simplification. Dipertahankan sebagai pagar ukuran langkah, bukan sebagai metode tersendiri. |
| egm-review (Goldfish) | tinjau konteks-segar atas kesimpulan audit | **Cocok.** Dilakukan sebagai lintasan terakhir sebelum dokumen ini final; hasilnya dicatat di Bagian 7. |

Tidak ada skill yang dipaksakan demi daftar: bila keempatnya tidak ada,
audit ini tetap berjalan dengan metode yang sama — skill memberi
disiplin & daftar periksa, bukan kesimpulan.

---

## 1. Keluhan A — "Beban di luar olahraga" hari ini salah

Tangkapan layar (22:58 WIB): kartu hari ini (Rabu 2 Des 2026) berstatus
"Tidak diketahui — dinilai dari 1 jam 14 menit yang teramati; 10 jam
16 menit tidak diketahui"; grid: Rab Pagi abu-abu, Rab Siang & Sore
bergaris putus-putus ("kemungkinan jam tidak dipakai"). Ground truth
user: jam dipakai terus sepanjang hari kerja.

### 1.1 Apa yang sebenarnya tersimpan (history.db salinan, read-only)

Seri detak `hr_series` per tanggal (waktu WIB):

| Tanggal | Sampel | Pertama | Terakhir |
|---|---|---|---|
| 2026-11-26 | 505 | 00:00 | 23:58 |
| 2026-11-27 | 593 | 00:00 | 23:58 |
| 2026-11-28 | 387 | 00:00 | 23:58 |
| 2026-12-01 | 639 | 00:00 | 23:52 |
| **2026-12-02** | **469** | **00:44** | **16:48** |

2 Des per jam: padat 30 sampel/jam pada 08:00–15:00, 25 sampel pada
16:00, **kosong total sesudah 16:48**. Hari pembanding teramati penuh.

### 1.2 Payload Garmin sendiri memang berhenti 16:48 (kategori ii — terbukti untuk ekor hari)

Payload `dailyHeartRate` 2026-12-02 dari simpanan mentah, per jam ambil:

| Diambil pukul | Isi payload (non-null) | Sampel terakhir |
|---|---|---|
| 08:49 (#52) | 194 | 07:38 |
| 14:31 (#54) | 194 | 07:38 |
| 15:31 (#55) | 428 | 15:26 |
| 21:38 / 21:43 | 469 | 16:48 |
| 22:31 (#56) | 469 | 16:48 |
| **23:10 (uji baca audit ini)** | **469** | **16:48** |

Simpanan kita **persis sama** dengan payload terakhir (469 = 469):
tidak ada kehilangan di jalur simpan untuk keadaan terakhir ini. Garmin
Connect memang belum mempunyai detak user sesudah 16:48 — bahkan pada
23:10. Ini pola jeda unggah jam→ponsel→cloud (data intraday naik
berkala), diperkuat pola pakai user sendiri (jam dilepas malam hari
sesudah kerja sampai menjelang tidur — blok Malam 17:30–22:30 memang
0 menit teramati di semua versi snapshot, dan itu jujur).

Akibat sahnya pada snapshot pipeline TERAKHIR (#56, dibangun 22:33):
blok ambient 2 Des = Pagi ringan (274 menit teramati), Siang ringan
(180), Sore ringan (170 teramati / 40 tidak diketahui), ringkasan
"Dinilai dari 10 jam 24 menit yang teramati; 1 jam 6 menit tidak
diketahui" — wajar dan jujur terhadap data yang ada.

### 1.3 Yang dilihat user BUKAN snapshot terakhir — melainkan snapshot basi di Space (kategori i — terbukti, dominan)

Snapshot yang tersimpan di Space (seed blueprint, `asOf`
2026-12-02T21:42:53+07:00, catatan gerbang #55) memuat untuk 2 Des
persis angka tangkapan layar:

- Pagi: `tidak_diketahui`, 74 teramati / 226 tidak diketahui
- Siang: `kemungkinan_tidak_dipakai`, 0 / 180
- Sore: `kemungkinan_tidak_dipakai`, 0 / 210
- Ringkasan: 74 / 616 — "1 jam 14 menit … 10 jam 16 menit …"

Nilai-nilai itu adalah hasil hitung atas seri detak yang **berakhir
07:38**: ringkasan harinya (74/616 + kalimat cakupannya) identik
persis dengan snapshot kandidat sinkron #54 yang terblokir pukul
13:39 — keadaan data yang sama. (Rincian selnya berbeda bentuk
karena waktu bangun berbeda: kandidat 13:39 menandai Siang/Sore
masih `future`; bangunan 21:42, sesudah hari berjalan penuh,
mengklasifikasikan blok kosong yang sama menjadi
`kemungkinan_tidak_dipakai` 0/180 dan 0/210.) Jadi pada pukul 21:42,
ketika snapshot blueprint dibangun, `hr_series` 2 Des di history.db
masih berakhir 07:38 — **padahal sinkron #55 (15:23–15:33) sudah
selesai "sukses" 6 jam sebelumnya**.

Bukti penentu: cadangan pra-program blueprint memuat `hr_series`
2 Des = **194 baris, berakhir 07:38** — sama dengan keadaan pagi
(berkas history.db cadangan itu ber-mtime 15:33:48, detik #55
selesai, jadi ia memotret keadaan tepat sesudah #55). Sinkron #55
tidak memperbarui seri hari berjalan sama sekali, dan tidak ada
yang tahu.

### 1.4 Akar cacatnya (kategori iii — terbukti): sapuan ingest serba-atau-tidak-sama-sekali + gagal lunak yang tertelan

Jalur simpan seri detak: fase backfill memanggil
`ambient_strain_v2.ingest_hr_window(conn, lo, hi)` atas SELURUH rentang
yang diambil (lo = 2026-03-08 dari potongan 90-hari, hi = hari ini →
±270 tanggal, satu subproses helper per tanggal, ±2,2 detik/tanggal).

Dua sifat berbahaya bertemu:

1. **Serba-atau-tidak-sama-sekali.** Versi lama `ingest_hr_window`
   menumpuk semua tanggal di memori dan memanggil `store_hr_rows`
   SEKALI di akhir. Satu pengecualian helper di tengah sapuan =
   nol baris tersimpan untuk seluruh rentang.
2. **Gagal lunak yang tertelan (silent failure).** Pemanggil di
   `backfill_history.py` membungkusnya `try/except` → hanya
   `print("(soft-fail dailyHeartRate: …)")` ke stdout fase yang
   ditangkap `sync.py` dan **tidak disimpan di mana pun** yang bisa
   dilihat user/Diagnostik. Sinkron tetap berakhir "sukses".

Bukti jalannya #55 dari log mentah: sapuan naik tanggal demi tanggal
15:24:26 (2026-03-08) → 15:30:04 (2026-08-08), lalu **berhenti** —
tidak ada pengambilan 2026-08-09…2026-11-29 dalam fase sapuan itu
(pengambilan 2026-11-30…12-02 pukul 15:31 adalah fase kelengkapan,
lihat kalimat berikutnya). Tidak ada fetch gagal yang terekam;
penyebab persis berhentinya (helper gugur sebelum menjawab, atau
subproses terputus/timeout) **tidak dapat dibedakan** dari sumber
yang tersimpan — dan ketidakbisaan membedakan itu sendiri adalah
temuan silent-failure-nya. Fase kelengkapan sesudahnya memang
mengambil payload 2 Des yang sudah tumbuh (15:31, berakhir 15:26),
tetapi fase itu tidak menulis `hr_series`. Hasil: seri berhenti di 07:38, snapshot #55 dan semua
bangunan sesudahnya (termasuk seed Space 21:42) menilai hari ini dari
data sampai 07:38 saja. Satu-satunya gejala yang terlihat sistem:
tes **T62 FAIL kelas peringatan** — tidak menahan promosi.

Pola yang sama terlihat di #53 (sapuan hanya 152 pengambilan, berhenti
di kisaran Agustus juga) — tanpa dampak terlihat karena keadaan data
pagi itu memang belum berubah.

Catatan keadilan klasifikasi (kategori iv — TIDAK terbukti cacat):
diberi data berakhir 07:38, klasifikasi v2 setia pada datanya — blok
kosong tanpa tanda "jam menyala tak terbaca" memang terdefinisi
`kemungkinan_tidak_dipakai`. Kesalahannya hulu (data basi), bukan
logika klasifikasi. Satu kerentanan tersisa yang dicatat sebagai
pengamatan: pada hari berjalan, blok kosong sesudah sampel terakhir
tidak bisa dibedakan dari tidak-dipakai bila simpanan sendiri basi;
penanda `hr_unreadable` tidak menolong karena ia ikut basi.

### 1.5 Kesimpulan Keluhan A

- (i) **Snapshot basi di Space — DOMINAN untuk yang dilihat user.**
  Space menampilkan snapshot bangunan 21:42 (gerbang #55); hasil
  sinkron #56 (22:33, ambient benar 624 menit teramati) tidak pernah
  masuk ke Space (lihat Bagian 3.3).
- (ii) **Batas ketersediaan intraday Garmin — TERBUKTI untuk ekor
  hari**: payload Garmin sendiri berakhir 16:48 sampai 23:10.
- (iii) **Cacat ambil/simpan hari berjalan — TERBUKTI**: ingest
  serba-atau-tidak + soft-fail tertelan membuat #55 (dan #53) gagal
  memperbarui seri hari berjalan tanpa jejak. **Sudah diperbaiki —
  lihat Bagian 5.**
- (iv) Cacat klasifikasi — **tidak terbukti**.

---

## 2. Keluhan B (bagian durasi) — sinkron manual memang lama, dan ini penyebab terukurnya

Durasi resmi (sync_log) + pengambilan `dailyHeartRate` per run
(dari `raw/index.jsonl`):

| Sinkron | Durasi | Fetch HR | Tanggal | Payload kosong (≤320 B) |
|---|---|---|---|---|
| #52 | 12,2 mnt | 274 | 270 | 207 |
| #53 | 8,9 mnt | 152 | 151 | 147 |
| #54 (ulang) | 5,2 mnt | 9 | 8 | 4 |
| #55 | 10,5 mnt | 158 | 157 | 154 |
| #56 | 14,7 mnt | 274 | 270 | 207 |

Rekonstruksi fase #56 (882 detik) dari stempel waktu pengambilan +
mtime berkas:

- ±0–1 mnt: potongan ringkasan harian/tidur/HRV + aktivitas.
- **±22:20:18–22:31:17 (±11,0 mnt ≈ 75% total): sapuan ingest seri
  detak — 270 subproses helper, satu per tanggal, 2026-03-08 →
  2026-12-02** (4 pengambilan HR terakhir pada 22:31:27–22:31:51
  adalah pengulangan fase kelengkapan; total jendela sinkron 274).
  Dari sapuan itu, **207 panggilan (±7,6 mnt) adalah tanggal
  2026-03-08…2026-09-30 yang selalu kembali payload kosong 315
  byte** — data akun baru ada sejak 2026-10-01; tanggal-tanggal
  itu tidak akan pernah berisi, tetapi diambil ulang penuh pada
  SETIAP sinkron penuh.
- ±1 mnt: kelengkapan/respirasi/baseline/bangun snapshot + konteks
  chat (chat_context.json tertulis 22:32:49).
- ±1 mnt: suite tes pipeline penuh + gerbang + promosi (selesai
  22:33:46).

Ironinya: #53/#55 yang "lebih cepat" justru cepat karena sapuannya
gugur di tengah (Bagian 1.4) — kecepatan semu dari kegagalan diam.

Fase lain yang ikut menyumbang: setiap sinkron penuh juga memindai
ulang 95 record harian (new 0 / changed 0–1 / same 93–95 pada
#52–#56) dan menjalankan seluruh suite tes (140 tes) sebelum promosi —
keduanya memang penjaga kualitas, bukan pemborosan, tetapi membuat
lantai durasi tetap ±2 mnt bahkan bila pengambilan sudah ramping.

## 3. Keluhan B (bagian umpan balik) — mengapa user merasa "tidak ada feedback berhasil atau belum"

Perburuan silent-failure atas rantai umpan balik menemukan empat
mata rantai putus/lemah:

1. **Header hanya membaca gerbang snapshot yang SUDAH TERBIT.**
   Status header ("Sinkron manual terakhir: … 15.33 WIB · LULUS
   DENGAN PERINGATAN") berasal dari `syncGate` tersimpan di payload
   Space — ia hanya berubah bila snapshot baru berhasil DISIMPAN ke
   Space. Selama run berjalan (10–15 mnt), header menampilkan hasil
   run SEBELUMNYA seolah keadaan sekarang. Pipeline sebenarnya
   menulis status hidup `sync_status.json` berstatus "berjalan"
   sejak detik pertama (sync.py `write_status()` per fase) — tetapi
   tidak ada permukaan Space yang membacanya sebagai indikator
   berjalan.
2. **Keadaan "berjalan" terkubur di Diagnostik.** Menekan Perbarui
   membuat RunRecord berstatus "berjalan" (single-flight, tercatat
   di Diagnostik tab Lainnya) dan menelurkan TUGAS AGEN
   (`spawnSyncTask`) yang menjalankan sync.py lalu wajib memanggil
   `saveSnapshotByRef` + `finishRun`. Di Dashboard sendiri tidak ada
   penanda berjalan/selesai; keterangan tombol bersifat statis.
3. **Pengiriman hasil ke Space adalah mata rantai paling rapuh —
   dan gugurnya tidak terlihat.** Untuk #56: pipeline selesai
   "sukses" 22:33:46, tetapi pada 22:52 (build artefak berikutnya)
   gerbang tersimpan di Space masih #55, dan tangkapan layar 22:58
   membuktikan snapshot #56 belum tampil. Entah tugas agennya gugur
   di tengah run panjang, atau `saveSnapshotByRef` menolak
   (preseden persis ini terjadi pada run sesudah #54: penolakan
   "syncId tidak cocok"), **tidak ada catatan kegagalan pengiriman
   yang sampai ke user** — penolakan hanya hidup di laporan tugas
   agen. Run yang yatim (agen mati sebelum `finishRun`) juga tidak
   memiliki pengawas yang menutupnya sebagai gagal di Space.
4. **Kegagalan parsial di dalam pipeline tidak naik kelas.**
   Soft-fail ingest (Bagian 1.4) tidak masuk `sync_status.json`
   sebagai peringatan bernama; satu-satunya jejak adalah T62 FAIL
   di daftar peringatan gerbang — tercampur 140 tes, tanpa kalimat
   awam "data detak hari ini belum lengkap".

Gabungan 1–4 menjelaskan persis pengalaman user: menekan Perbarui →
menunggu ±15 menit tanpa penanda → aplikasi tetap menampilkan data
lama (bahkan sesudah pipeline menyatakan sukses) → tidak ada
ringkasan berhasil/gagal yang bisa dibaca.

---

## 4. Usulan perbaikan yang TIDAK diterapkan ronde ini (di luar kelas kecil/aman)

Pipeline:
- **U-B1. Umpan status bernama untuk soft-fail fase.** sync.py
  menangkap stdout fase; pola soft-fail backfill (detak/BB) perlu
  dipetakan menjadi entri `peringatan` bernama di sync_status.json
  (mis. "ingest seri detak gagal sebagian: …") agar gerbang + header
  bisa menampilkannya dengan kalimat awam. Menyentuh orkestrasi
  status sinkron → usulan, bukan perbaikan kecil.
- **U-B2. Refresh inkremental sebagai bawaan tombol Perbarui.**
  Jalur `--days` sudah ada (dipakai jenis resync, 3 hari). Menjadikan
  refresh harian = jendela beberapa hari + pemindaian penuh berkala
  mengubah semantik janji sinkron → keputusan tersendiri. Estimasi
  dampak bila disetujui: pengambilan HR turun ke ±4 tanggal
  (±10 detik) dan total refresh menjadi ±2–4 mnt (lantai fase
  bangun+tes), dari 10–15 mnt.
- **U-B3. Pakai ulang payload yang sudah diambil fase lain.**
  Pada #55/#56 tanggal-tanggal akhir diambil 2× (fase backfill/
  kelengkapan + ingest). Menyatukan konsumsi payload per tanggal
  menghemat ±1 mnt — tetapi mengubah kontrak antar-fase; usulan.

Space/UI (perlu ronde edit Space tersendiri):
- **U-B4. Indikator berjalan di header**: polling `sync_status.json`
  (sudah di allowlist privileged) selama ada run "berjalan" →
  "Sinkron sedang berjalan sejak HH:MM · ±X menit", tombol Perbarui
  nonaktif selama itu (single-flight sudah ada di server; cerminkan
  ke tombol).
- **U-B5. Ringkasan selesai yang menetap**: sesudah `finishRun`,
  tampilkan banner sampai ditutup user: berhasil/gagal + gerbang +
  jumlah baru/berubah + durasi + jam selesai; header hanya maju
  bila snapshot benar-benar tersimpan.
- **U-B6. Pengawas run yatim + kegagalan pengiriman terlihat**: run
  "berjalan" yang melewati batas wajar tanpa `finishRun` ditutup
  sebagai "terputus" oleh sapuan berkala Space (mekanisme
  `applySweep` sudah ada) dan penolakan `saveSnapshotByRef` wajib
  tertulis sebagai pesan run yang gagal — bukan hanya laporan agen.

---

## 5. Perbaikan yang DITERAPKAN ronde ini (D124-G)

Satu-satunya cacat yang masuk kelas kecil/aman/terukur: fungsi
`ingest_hr_window` di `ambient_strain_v2.py`. Tiga perilaku baru
(disiplin code-simplification: satu fungsi; egm-lite: tanpa
arsitektur baru). Soal "identik": keadaan akhir basis data pada
jalur sukses sama untuk tanggal-tanggal di dalam rentang `daily`
— parser dan upsert per baris tidak berubah, dan payload kosong
terbukti tidak menyimpan baris apa pun. Satu pengecualian teoretis
yang disadari: detak hipotetis pada tanggal SEBELUM record `daily`
pertama akan disimpan versi lama dan tidak oleh versi baru —
persis perilaku yang dijepit, dan terbukti kosong pada 207
pengambilan nyata dua sinkron penuh. Pengukuran "sebelum" pada
tabel di bawah menjalankan berkas pra-edit yang sesungguhnya
(disalin utuh sebelum edit pertama ronde ini), bukan rekonstruksi.

1. **Simpan per tanggal** segera sesudah tanggal diurai — kegagalan
   satu tanggal tidak lagi membuang hasil tanggal lain.
2. **Hari ujung rentang (hari berjalan) diambil lebih dulu**,
   sisanya menaik — data penentu kesegaran kartu tidak lagi antre
   terakhir di belakang ±270 tanggal.
3. **Awal rentang dijepit ke tanggal `daily` pertama** — 207
   panggilan kosong prasejarah (Mar–Sep 2026) hilang dari setiap
   sapuan penuh.

Pengecualian pada tanggal gagal tetap naik ke pemanggil (perilaku
soft-fail pemanggil tidak berubah) — yang berubah hanya bahwa hasil
sebelumnya sudah tersimpan.

### Bukti sebelum/sesudah terukur + vonis (aturan user 23:18)

Fixture identik untuk kedua versi (DB memori; daily 2026-11-28…
2026-12-02; jendela minta 2026-11-01…2026-12-02; helper dipalsukan
dan GAGAL di 2026-11-30). Kode lama diukur dari cadangan pra-edit,
kode baru dari berkas live:

| Ukuran | Sebelum (lama) | Sesudah (baru) | Vonis |
|---|---|---|---|
| Tanggal tersimpan saat sapuan gagal di tengah | **0** (semua hasil dibuang) | **3** (2026-11-28, 2026-11-29, **2026-12-02**) | **TERBUKTI POSITIF** |
| Pengecualian ke pemanggil (perilaku soft-fail) | naik | naik (sama) | identik — tidak berubah |
| Panggilan helper pada fixture | 30 (mulai 2026-11-01, menaik) | 4 (mulai **2026-12-02**, lalu 11-28, 11-29, gagal 11-30) | **TERBUKTI POSITIF** |
| Panggilan kosong prasejarah per sinkron penuh (log nyata #52/#56) | 207 dari 270 | 0 (rentang terjepit di 63 tanggal data) | **TERBUKTI POSITIF** (jumlah panggilan) |
| Hasil suite pipeline | 140 tes; FAIL T62 + T06 (tercatat di gerbang #56) | **141 tes = 139 PASS / 2 FAIL** — FAIL yang sama persis (T62, T06); **T108 baru PASS 4/4** | **TERBUKTI POSITIF** (tanpa regresi, perilaku terkunci tes) |
| Durasi sinkron penuh ujung-ke-ujung | 14,7 mnt (#56 terukur) | estimasi ±5–6 mnt dari aritmetika panggilan (270→63 × ±2,2 dtk + lantai fase ±2–3 mnt) | **BELUM TERBUKTI** — menunggu satu sinkron manual sungguhan; audit ini dilarang menjalankannya sebagai pembuktian. Perbaikan TIDAK dibalik karena dimensi yang belum terbukti hanyalah kecepatan total; dimensi kebenaran (baris pertama–ketiga) sudah terbukti dan membalikkannya akan mengembalikan cacat. |

- Manifes kode ditulis ulang + terverifikasi (45 berkas, check OK)
  agar sinkron berikutnya tidak terblokir gerbang manifes.
- Dampak Keluhan A ke depan: skenario #55 tidak bisa berulang dalam
  bentuk yang sama — bila sapuan gugur lagi, seri hari berjalan
  (yang diambil pertama) sudah tersimpan lebih dulu, dan snapshot
  berikutnya menilai dari data seterbaru yang berhasil diambil.

### Yang sengaja TIDAK diubah

Ambang/klasifikasi ambient v2, semantik gerbang, kontrak skema,
arsitektur sinkron, status T62 (keputusan perlakuan hari berjalan
tetap milik user — E-15), dan seluruh sisi Space. Snapshot serta
history.db tidak dibangun ulang oleh ronde ini; snapshot Space yang
basi akan tergantikan pada sinkron manual berikutnya yang
pengirimannya berhasil (lihat U-B4…U-B6 untuk ketahanannya).

---

## 6. Ringkasan satu halaman untuk keputusan

- User benar: kartu hari ini salah menilai — tetapi pipeline terakhir
  sebenarnya sudah benar (624 menit teramati). Yang salah adalah
  **rantai kesegaran**: ingest diam-diam gagal di #55 → snapshot
  Space basi → hasil #56 pun tidak terkirim ke Space tanpa jejak.
- Garmin sendiri memang belum punya data user sesudah 16:48 (uji
  baca 23:10) — ekor sore hari ini akan terisi sesudah jam kembali
  menyinkronkan (pola biasanya: menjelang/saat tidur).
- Sinkron lama terutama karena **207 panggilan kosong prasejarah
  (±7,6 mnt)** + sapuan 270 tanggal per subproses; perbaikan ronde
  ini memangkasnya menjadi 63 tanggal dan membuat kegagalan sapuan
  tidak lagi menghapus hasil — estimasi total ±5–6 mnt, menunggu
  pembuktian sinkron sungguhan.
- Umpan balik: status berjalan sebenarnya sudah ditulis pipeline
  tetapi tidak pernah ditampilkan; pengiriman hasil ke Space adalah
  titik gugur tanpa jejak. Perbaikannya terdaftar sebagai U-B4…U-B6
  (perlu ronde Space) dan U-B1 (orkestrasi status).

---

## 7. Hasil tinjau Goldfish (egm-review, konteks segar)

Peninjau independen (hanya membaca dokumen ini + sumbernya,
read-only) memeriksa 7 klaim penentu. Hasil: **seluruh angka
penentu TERKONFIRMASI dari sumber** — cakupan hr_series (Klaim 1),
ekor payload per jam ambil (2), isi cadangan pra-blueprint (3),
angka ringkasan kedua snapshot (4), total fetch #55/#56 + 207
payload kosong (5), total durasi #56 = 882 detik (7).

Tiga penguatan redaksional diturunkan menjadi inferensi
berkualifikasi atas temuan peninjau, dan sudah diperbaiki di
dokumen ini:

1. "Identik byte-per-byte" (1.3) → yang identik adalah ringkasan
   hari (74/616 + kalimatnya); rincian sel berbeda bentuk karena
   waktu bangun snapshot berbeda (`future` pada kandidat 13:39 vs
   `kemungkinan_tidak_dipakai` pada bangunan 21:42).
2. "Tidak ada pengambilan 2026-08-09+" (1.4) → kini berkualifikasi
   "dalam fase sapuan itu"; penyebab berhenti persisnya dinyatakan
   tidak dapat dibedakan (helper gugur vs subproses terputus).
3. Atribusi sapuan #56 (Bagian 2) → sapuan monoton = 270 fetch
   ±11,0 mnt; 4 fetch terakhir adalah fase kelengkapan. Penanda
   waktu cadangan 1.3 juga dikoreksi (mtime 15:33:48, bukan ±21:18)
   dan kualifikasi "jalur sukses identik" diperjelas di Bagian 5.

Asumsi tak terucap lain yang dicatat peninjau dan diterima:
penghitungan fetch per run mengasumsikan jendela indeks mentah =
jendela sinkron (terverifikasi disjoint untuk #52–#56), dan jepit
`MIN(daily)` bertumpu pada pengamatan payload kosong Mar–Sep 2026,
bukan kontrak API — keduanya kini tertulis eksplisit di tempatnya.
