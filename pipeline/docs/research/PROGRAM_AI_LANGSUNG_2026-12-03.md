# Program Pelaksanaan Tahap LANGSUNG Riset Teknologi AI — Laporan Ronde

**Tanggal:** 2026-12-03 (mulai 23:43 WIB, persetujuan user
"Jalankan semua tahap LANGSUNG riset AI sekarang").
**Keputusan pencatatan:** D154-G / Entri 89-G. (Nomor
direservasi ulang dua kali selama ronde berjalan karena dua
ronde paralel mendarat lebih dulu: D152-G untuk riset AI
belajar mandiri dan D153-G untuk penilaian arsitektur —
koordinasi nomor berjalan sebagaimana mestinya dan tidak ada
nomor ganda; cek-nomor akhir BERSIH.)
**Koordinator program:** Orchestrator. **Pemilik per butir:**
sesuai registri (SI-44/45/46: Computation + AI Engineer &
Insight; SI-43: AI Engineer & Insight; SI-49: AI Chat
Guardrails + Computation; SI-47: Computation + System R&D).
**Pelaksana:** agen pelaksana teknis di bawah piagam para
pemilik; Muse agen induk koordinator akhir (memetakan,
mendelegasikan, memverifikasi terhadap bukti, mencatat,
melaporkan — D133-G/D146-G/D147-G).
**Wilayah:** salinan pengembangan `garmin_base_graph` saja.
Produksi tidak disentuh. Cadangan SHA-verified sebelum mulai:
`garmin_base_graph_backup_ailangsung_pre/` (1.493 berkas,
SHA256SUMS terverifikasi OK).

## Batas yang ditegakkan

Hanya tahap LANGSUNG. TIDAK dikerjakan: SI-42 (jalur eksekusi
kode tulisan model — PERLU KEPUTUSAN), SI-48, dan tahap
pakai-resmi/terbit/tampilan dari SI-44/45/46/47. Ambang
gerbang, aturan terbit, kalibrasi beku (hrMaks 195,
hrOutlierBatas 200, siang_standar_jam 7,0, kebutuhanTidurJam
8), anchor, dan janji tampilan tidak berubah. Pustaka/model
hanya dipasang di venv terisolasi `~/workspace/tools/`
(ebm-venv, moment-venv); inferensi lokal; data user tidak
keluar mesin. Snapshot & konteks chat tersimpan TIDAK
diterbitkan ulang oleh ronde ini — hash keduanya identik
dengan cadangan awal ronde (snapshot.json
`94916b518722…`, chat_context.json `4637891366fa…`).

## Hasil per butir

### 1. SI-44 tahap ukur (Computation + AI Engineer & Insight) — SELESAI

Modul baru `konformal_radar.py`; substrat ukur
`docs/learning/KONFORMAL_RADAR.json` (mode "pengukuran",
tidak tampil). Skor per hari = deviasi anomali arah terkuat
di antara sinyal radar (fungsi sinyal yang sama dengan blok
terbit), dinilai atas riwayat user sendiri:

- **63 dari 64 hari ternilai** (2026-10-01 tidak ternilai —
  tidak ada komponen terukur).
- Nilai-p konformal tinggalkan-satu-keluar + koreksi
  Benjamini–Hochberg: **0 hari terflag pada q=0,10 dan 0 hari
  pada q=0,20**. Varian berurutan (jendela mengembang, 49 hari
  ternilai): juga **0 terflag**.
- Nilai-p terkecil yang mungkin pada n=63 adalah 1/63 =
  **0,0159** — persis nilai-p hari teratas **2026-12-02**
  (skor 5,26; status radar pantau). Agar satu hari pun
  bertahan BH, q harus ≈ **1,0** (qMinimumAdaFlag = 1,0) —
  taraf yang tidak lagi berarti pengendalian.
- **Vonis jujur:** jaminan laju alarm palsu metode ini
  terpenuhi secara vakum pada ukuran data sekarang (0 flag =
  0 alarm palsu, tetapi juga 0 deteksi bersertifikat). Pada
  n=63 lapisan konformal adalah **alat ukur kejujuran, belum
  alat penflag**; nilainya tumbuh seiring hari terkumpul.
- **Pengaman terbukti:** blok radar terbit identik sebelum–
  sesudah (SHA-256 blok `compute_block` untuk 2026-12-03
  sama; tes T136 juga membuktikan blok tersimpan di snapshot
  sama persis dengan hitung segar). Perilaku radar tidak
  berubah.

**Temuan lintas-butir (koreksi penting):** laju dasar SI-38
yang tercatat (48 tenang / 16 pantau / 0 waspada) ternyata
**keliru** — `kalibrasi_radar.py` meneruskan seluruh tuple
kembalian `_beban_kemarin` ke `bool()` (tuple tak kosong
selalu True), sehingga semua hari dianggap berkonteks
olahraga berat dan status waspada tidak pernah tercapai.
Dengan semantik blok terbit yang benar: **48 tenang /
13 pantau / 3 waspada** (hari waspada: 2026-10-09,
2026-10-12, 2026-11-02). Gabungan peringatan tetap 16 hari
(7,5 per 30 hari) dan ikutan tidak berubah (aktivitas 12,
jurnal 0, lab 0). Perbaikan satu baris + regenerasi substrat
dilakukan pada ronde yang sama; lampiran koreksi tertulis
pada dokumen pengukuran SI-38. Blok radar TERBIT tidak
pernah salah — kekeliruan hanya di alat ukur SI-38.

### 2. SI-45 tahap bayangan (Computation + AI Engineer & Insight) — SELESAI

Modul baru `profil_bentuk.py`; substrat bayangan
`docs/learning/PROFIL_BENTUK.json` (tidak terbit, tidak
tampil). Matrix profile self-join per hari atas seri detak
intra-hari tersimpan (**33.744 titik, 64 hari**, jarak
seragam 120 detik), subsekuens **30 menit** (15 sampel),
zona eksklusi 15, pencarian sesama hari yang sama (dicatat
apa adanya sebagai batas metode ronde ini). Hitung di
`stat_venv` (numpy); sisi pipeline murni pustaka standar;
degradasi jujur "lewat — tidak tersedia" bila venv hilang.

- **Verifikasi di dalam run:** silang hitung kasar dua-loop —
  selisih profil maks **3,1e-15** (< 1e-6, lolos); diskord
  tertanam sintetis ditemukan pada indeks **214** vs tanam
  200 (dalam ±15, lolos).
- **Waktu jalan 1,58 detik** untuk 64 hari; tidak ada hari
  dilewati.
- **Diskord teratas** (jarak z-normalisasi; maksimum teoretis
  √30 ≈ 5,48): 2026-10-13 **08:58–09:26 skor 4,07** (segmen
  rata-rata 69,2 bpm; tetangga terdekat 15:24 rata-rata
  68,5); 2026-11-10 **01:12–01:40 skor 4,00** (rata-rata
  49,3); 2026-10-01 19:22–19:50 skor 3,96; 2026-10-26
  09:38–10:06 skor 3,95; 2026-11-02 00:40–01:08 skor 3,90.
  Substrat menyimpan 8 teratas + diskord utama tiap hari,
  masing-masing dengan kalimat penjelasan awam.

### 3. SI-43 (AI Engineer & Insight) — SELESAI

Modul baru `refleksi_usulan.py` (murni pustaka standar);
substrat internal `docs/learning/REFLEKSI_USULAN.json`.
Tiga lintasan deterministik terhitung kode — A kekuatan
statistik, B ketahanan konteks (memakai substrat SI-32/35/41
ronde sebelumnya), C kebaruan vs registri — konsensus lolos
bila ≥2 dari 3 lintasan ≥ 50. Dijalankan atas **47 usulan
tercatat** penilaian gerbang terakhir (17 penghubung + 30
wawasan; termasuk P5 yang dipensiunkan sesudah penilaian
oleh D142-G — keberadaannya dicatat di substrat):

- **26 dari 47 lolos saringan.** Tab silang terhadap vonis
  gerbang sebenarnya: **21 terbit & lolos, 0 terbit & gugur,
  5 tertahan & lolos (W06a, W12, W13, P4a, P5), 21 tertahan &
  gugur**. Kelima tertahan-lolos adalah kandidat antrean
  penilaian berikutnya — bukan promosi; saringan tidak
  mengubah vonis terbit apa pun (sesuai rancangan).
- Peringkat teratas: W05b 99,9; P6a 97,4; W09 94,1; P2a
  93,4; W21 92,3. Terendah: keluarga W17 (±28–31). Tidak
  ditemukan pasangan mirip lintas-keluarga pada ambang
  kemiripan judul yang ditetapkan.

### 4. SI-49 (AI Chat Guardrails + Computation) — SELESAI

Pemeriksa jawaban chat naik ke **cek-angka v3** (lapisan
baru di `cek_angka.py`, di samping lapisan angka SI-24 dan
arah/proposisi SI-34):

- **Registri sitasi dibangun kode** dari dokumen lokal
  proyek: **54 sumber** — 23 paper terverifikasi (P01–P23;
  daftar "Tidak Terverifikasi" pada dokumen paper TIDAK
  ikut), 12 sumber riset [W1]–[W12], 19 sumber riset
  [A1]–[A19].
- Aturan: klaim literatur wajib membawa sitasi kurung siku;
  pemeriksa memverifikasi (1) id sitasi ADA di registri,
  (2) klaim DIDUKUNG sumbernya — irisan konsep khas
  (leksikon dwibahasa Indonesia–Inggris, dihitung kode,
  bukan dinilai model) ≥ 1. Gagal salah satu → SELURUH
  kalimat ditahan gagal-tertutup dan diganti pernyataan
  jujur, pola yang sama dengan arah terbalik SI-34. Klaim
  berpenanda literatur tanpa sitasi juga ditahan.
- **Bukti kasus** (dikunci tes T139): klaim bersitasi sah
  [P04] (keteraturan tidur & mortalitas) lolos utuh; sitasi
  karangan [P99] ditahan sebagai "karangan"; sitasi nyata
  tetapi tidak mendukung [A17] (tentang agen AI, dipakai
  untuk klaim tidur) ditahan; klaim literatur tanpa sitasi
  ditahan. Seluruh tes pemeriksa yang ada tetap lulus;
  ekspektasi string versi pada dua tes lama (T79, T131)
  diperbarui mekanis v2→v3 dan dicatat terbuka di D154-G —
  preseden yang sama dengan kenaikan v1→v2 pada D150-G.
- Batas jujur: dukungan dinilai pada taraf konsep, bukan
  kalimat-per-kalimat; klaim yang konsepnya tak terbaca
  leksikon dinyatakan tidak didukung (ditahan), bukan lolos.

### 5. SI-46 bayangan BERSYARAT (Computation + AI Engineer & Insight) — SELESAI, vonis terbelah

Modul baru `ebm_bayangan.py`; substrat bayangan
`docs/learning/EBM_BAYANGAN.json`. Model kaca aditif EBM
(InterpretML 0.7.8) di venv terisolasi `ebm-venv`, syarat
keras riset ditegakkan: 3 fitur per pasangan, TANPA
interaksi, penyusutan kuat (laju belajar 0,02, daun minimum
8, bin 32), validasi tinggalkan-satu-keluar penuh, head-to-
head melawan median global / belah-median / linier univariat
pada lipatan yang sama. Waktu jalan total 78 detik.

- **Pasangan durasi tidur → Body Battery tertinggi: LAYAK.**
  n=62. MAE LOO: EBM **8,01** < linier 13,58 < belah-median
  16,23 < median global 17,26 (RMSE 11,02 vs 17,33).
  Kurva bentuk ketiga fitur + pita galat bootstrap tersimpan
  di substrat.
- **Pasangan beban latihan → HRV malam berikut: GUGUR.**
  n=62. MAE LOO: EBM 7,22 — menang dari belah-median 8,13
  dan median global 10,73 tetapi **kalah dari linier 7,03**
  (RMSE-nya memang terbaik, 9,10 vs 9,50, tetapi syarat
  kerasnya adalah MAE melawan kedua pembanding). Model yang
  tidak mengalahkan pembanding sederhana dinyatakan gugur
  untuk pasangan ini, sesuai aturan riset. Catatan data:
  beban per hari memakai menit intensitas + kalori aktif +
  langkah (kolom TRIMP per hari tidak tersimpan).

### 6. SI-47 uji bayangan (Computation + System R&D) — SELESAI, vonis GUGUR

Modul baru `moment_bayangan.py`; substrat bayangan
`docs/learning/MOMENT_BAYANGAN.json`. MOMENT-1-small (bobot
terbuka resmi AutonLab) di venv terisolasi `moment-venv`
(torch CPU; pemasangan `momentfm` perlu jalur `--no-deps` +
dependensi modern manual karena pin numpy lamanya tidak
punya wheel Python 3.12 — dicatat sebagai pelajaran
pemasangan). Peran deskriptif saja: embedding seri detak
per hari (dirapikan ke 512 titik) + kemiripan antar-hari.
**Kriteria dinyatakan di kode SEBELUM model dijalankan:**
(a) waktu total ≤ 900 detik CPU; (b) Spearman peringkat
tetangga vs pembanding sederhana (jarak atas fitur agregat
harian) ≥ 0,50.

- Percobaan pertama gagal teknis (API momentfm meminta
  tensor torch, bukan numpy) — diperbaiki, bobot 145 MB
  terunduh sekali ke cache di dalam venv.
- **Waktu: LULUS telak** — total **20,4 detik** (muat model
  dari cache 13,8 dtk; embedding 64 hari 5,1 dtk; dimensi
  embedding 512).
- **Kesepakatan: GAGAL tipis** — Spearman rata-rata
  **0,4968 < 0,50**; tumpang tindih 5 tetangga teratas
  0,31; Spearman hari terburuk −0,558.
- **Vonis: GUGUR.** Angka 0,4968 tidak dibulatkan ke atas
  melewati ambang yang dinyatakan sebelum jalan. Embedding
  MOMENT tidak dipakai untuk apa pun.

## Tes & suite

Tes baru: T136 (SI-44 + identitas blok radar + laju dasar
terkoreksi), T137 (SI-45), T138 (SI-43), T139 (SI-49),
T140 (SI-46), T141 (SI-47) — semuanya kelas PERINGATAN,
terdaftar di TEST_REGISTRY. Berkas kode manifes bertambah
56 → **61** (lima modul baru); manifes ditulis ulang dan
ceknya OK.

Hasil run akhir (dinyatakan apa adanya): suite keadaan
**170 PASS / 2 FAIL / 2 WARN dari 174** — keenam tes baru
ronde ini PASS. Keempat hasil bukan-PASS sisanya BUKAN dari
ronde ini: S02 dan C03 FAIL serta cek gagal di dalam T97
dan T99 (WARN) semuanya menunjuk **2026-12-04** — suite
berjalan sesudah tengah malam WIB atas basis data yang hari
tersinkron terakhirnya 2026-12-03, sebelum sinkron pertama
hari baru ada (pada siang 2026-12-03 suite yang sama
168/168 PASS, catatan D150-G). Tidak ada kode ronde ini
yang menyentuh kelengkapan/sinkron/kesiapan. Suite hermetik
**6/6 PASS**; suite laporan **15/15 PASS**.

## Yang TIDAK berubah & sisa PERLU KEPUTUSAN

Tidak berubah: ambang gerbang, aturan terbit, PENILAIAN_
GERBANG, kalibrasi beku, anchor, janji tampilan, snapshot &
konteks chat tersimpan (hash identik dengan awal ronde),
produksi. Perubahan internal berlaku resmi lewat sinkron
manual berikutnya.

Tetap menunggu keputusan user (tidak dikerjakan ronde ini):
SI-42; SI-48; tahap pakai-resmi SI-44 (status konformal
sebagai syarat/label peringatan); tahap terbit SI-45
(diskord sebagai sinyal resmi — wajib kalibrasi SI-44/38
lebih dulu); tahap tampilan/pakai SI-46 (kurva bentuk
pasangan tidur → Body Battery yang dinyatakan layak);
pemakaian SI-47 tertutup oleh vonis gugur (penilaian ulang
hanya lewat ronde/keputusan baru). Label tampil frekuensi
SI-38 juga tetap menunggu.

## Arsip pesan resmi ronde ini

### MSG-GBG-20261203-068 — Computation + AI Engineer & Insight → Orchestrator (SI-44)

JENIS: LAPORAN HASIL. Tahap ukur konformal selesai:
63/64 hari ternilai, 0 terflag pada q=0,10/0,20 (kedua
varian), hari teratas 2026-12-02 (5,26; p=0,0159),
qMinimumAdaFlag 1,0 — jaminan terpenuhi vakum pada n=63.
Blok radar terbit identik (SHA cocok; tes T136). Temuan
lintas: laju dasar SI-38 terkoreksi 48/13/3 (sebab: tuple
`_beban_kemarin` di-bool-kan di kalibrasi_radar.py);
perbaikan + regenerasi + lampiran koreksi selesai ronde
yang sama. Tahap pakai tetap PERLU KEPUTUSAN.

### MSG-GBG-20261203-069 — Computation + AI Engineer & Insight → Orchestrator (SI-45)

JENIS: LAPORAN HASIL. Bayangan matrix profile selesai:
33.744 titik/64 hari, verifikasi silang 3,1e-15, diskord
tertanam 214 vs 200, waktu 1,58 dtk; diskord teratas
2026-10-13 08:58–09:26 (4,07). Substrat bayangan saja;
terbit tetap PERLU KEPUTUSAN (tes T137).

### MSG-GBG-20261203-070 — AI Engineer & Insight → Orchestrator (SI-43)

JENIS: LAPORAN HASIL. Saringan refleksi 3 lintasan +
konsensus berjalan atas 47 usulan: 26 lolos; tab silang
21/0/5/21 terhadap vonis gerbang; tidak ada vonis berubah.
Kandidat antrean berikutnya: W06a, W12, W13, P4a, P5
(bukan promosi). Tes T138.

### MSG-GBG-20261203-071 — AI Chat Guardrails + Computation → Orchestrator (SI-49)

JENIS: LAPORAN HASIL. cek-angka v3 live di kode: registri
54 sumber terverifikasi dari dokumen lokal; sitasi sah
lolos, karangan/tidak mendukung/tanpa sitasi ditahan
gagal-tertutup (kasus bukti di tes T139); tes pemeriksa
lama tetap lulus (string versi T79/T131 diperbarui mekanis,
tercatat di D154-G).

### MSG-GBG-20261203-072 — Computation + AI Engineer & Insight → Orchestrator (SI-46)

JENIS: LAPORAN HASIL. Bayangan bersyarat EBM selesai
dengan vonis terbelah: tidur → Body Battery LAYAK (MAE
8,01 vs linier 13,58); beban → HRV GUGUR (7,22 vs linier
7,03). Kurva bentuk + pita galat pasangan layak tersimpan
di substrat bayangan. Tampilan/pakai tetap PERLU
KEPUTUSAN. Tes T140.

### MSG-GBG-20261203-073 — Computation + System R&D → Orchestrator (SI-47)

JENIS: LAPORAN HASIL (VONIS GUGUR). Uji bayangan MOMENT-1-
small: kriteria pra-jalan (≤900 dtk; Spearman ≥0,50) —
waktu 20,4 dtk lulus, Spearman 0,4968 gagal tipis. Vonis
GUGUR tanpa pembulatan; embedding tidak dipakai. Pelajaran
pemasangan momentfm (jalur --no-deps di Python 3.12)
tercatat. Tes T141.
