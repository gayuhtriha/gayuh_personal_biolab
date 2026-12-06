# PESAN AGEN — D190-G Bagian 1 + 2 (Verification Gate)

```text
PESAN AGEN | ID: MSG-GBG-20261206-009 | REF: D190-G (DECISIONS.md) + Entri 136-G (CHANGELOG.md)
DARI: verification-gate
KE: koordinator pelaksana ronde D190-G
JENIS: LAPORAN_HASIL
TOPIK: d190g-bagian1-t03-presisi-h71 + bagian2-t113-invarian-dinamis-dua-lapis-h72-e36-tertutup-penuh
PRIORITAS: normal
ISI: Bagian 1 SELESAI: pola rentang T03 (tes penjaga label/ambang stres
  hardcoded) disempitkan PRESISI untuk konteks fikstur H71 (fikstur
  deterministik modul peta panas detak) — pengecualian hanya berlaku pada
  baris putaran menit/detak di tests_hermetik_bagian_09.py yang memuat
  seluruh konteks fiksturnya; larangan hardcode di modul produksi TIDAK
  dilonggarkan; fikstur H71 TIDAK diubah. Uji mutasi dua arah 6/6 sesuai
  harapan (label tunggal produksi FAIL, tuple rentang produksi FAIL,
  tuple sama di berkas lain FAIL, tuple sama tanpa konteks di berkas
  H71 sendiri FAIL, bersih PASS) — hidden_files/d190_mutasi_t03.log.
  Bagian 2 SELESAI: sub-cek himpunan/count beku pola W pada T113 DIGANTI
  invarian dinamis dua lapis atas data hidup (detail Bagian 2 di bawah);
  SI-07 tetap DITOLAK (rumus/ambang W18 tidak dinilai ulang/diubah;
  daftar beku TIDAK diganti 11 -> 10); penguncian tetap dipindah ke
  fikstur sintetis beku hermetik BARU H72; uji mutasi invarian 7/7
  sesuai harapan — hidden_files/d190_mutasi_t113.log. E-36 (selisih
  vonis berkas vs hitung-ulang live keluarga W) TERTUTUP PENUH di
  ERROR_REGISTRY.md + .json (status pengawal: penuh di kedua berkas).
  Suite penutup bagian ini: tests_pipeline.py 163/163 PASS exit 0
  (ranAt 2026-12-06T12:10:44 WIB), tests_hermetik.py 92/92 PASS exit 0
  (91 lama + H72). Manifes 192 -> 193 berkas (berkas baru
  tests_hermetik_bagian_10.py didaftarkan resmi; sidik semua berkas
  berubah diperbarui lewat write-manifest; sidik integritas
  deploy_tools.py diperbarui lewat jalur resmi tool_integrity.json);
  check-manifest exit 0. TIDAK ada perubahan rumus/ambang/statistik
  di modul produksi mana pun; produksi TIDAK disentuh.
BUKTI: hidden_files/d190_mutasi_t03.log (6/6 OK, berkas suntikan
  dipulihkan byte-per-byte, SHA cocok); hidden_files/
  d190_mutasi_t113.log (7/7 OK); hidden_files/d190_pipeline.log +
  d190_pipeline.json (163/163, ranAt 12:10:44 WIB);
  hidden_files/d190_hermetik.log (92/92 termasuk H72 PASS);
  code_manifest.json 193 berkas + check-manifest exit 0;
  ERROR_REGISTRY E-36 status penuh (md + json).
TINDAK LANJUT: koordinator pelaksana -> Verification Gate penutup
  (MSG-GBG-20261206-010, Bagian 4 D190-G): pembersihan /tmp resmi +
  keenam pemeriksaan penuh + kedua gerbang, dengan hasil exit
  tercatat eksplisit di CHANGELOG + RUN_LOG.
BATAS TANGGAPAN: siklus kerja berikutnya koordinator (penutupan D190-G)
```

## 0. Rantai delegasi

- **Penanggung jawab: Verification Gate** (agen gerbang verifikasi — pemilik kontrak tes, gerbang deploy, manifes, dan registri kesalahan gerbang).
- **Pelaksana: saya, pelaksana teknis di bawah piagam Verification Gate** (agents/verification-gate.md).
- **Didelegasikan oleh: koordinator pelaksana ronde D190-G**, atas mandat koordinator utama, atas keputusan user TRI D190-G (2026-12-06 11:52 WIB, DECISIONS.md).
- **Wilayah kerja: hanya salinan** `~/workspace/garmin_base_graph/`. Produksi `~/workspace/garmin_base/` dan `~/workspace/ts-spaces/` TIDAK disentuh/ditulis (bukti SHA di Bagian 5).

Arti istilah saat pertama disebut: **T03** = tes penjaga "tidak ada label/ambang stres hardcoded di pipeline"; **T113** = tes blok polaWawasan (blok pola wawasan statistik keluarga W di snapshot); **H71** = tes hermetik (tes terisolasi berfikstur beku) modul peta_panas_detak; **H72** = tes hermetik baru ronde ini untuk pola_wawasan; **E-36** = entri registri kesalahan tentang selisih vonis berkas gerbang vs hitung-ulang live keluarga W; **ESS** = ukuran sampel efektif (jumlah pasangan data sesudah koreksi autokorelasi); **SK** = selang kepercayaan 95%; **pFdr** = nilai-p sesudah koreksi FDR (pengendali proporsi temuan palsu antar-banyak-pola); **SI-07** = siklus penilaian ulang berkas vonis gerbang; **fikstur** = data contoh tetap untuk tes; **mutasi** = suntikan kesalahan sengaja untuk membuktikan tes tetap menangkapnya.

## 1. Bagian 1 — T03: penyempitan presisi konteks fikstur H71

**Yang dikerjakan** (`tests_pipeline_bagian_04.py`, fungsi `test_t03`, 449 -> 471 baris):

- Dokstring `test_t03` ditambah paragraf pengecualian D190-G di samping pengecualian D185-G yang sudah ada.
- Cabang pola rentang (`range_pat`) kini memeriksa konteks sebelum mencatat temuan. Pengecualian berlaku **hanya bila SEMUA syarat berikut terpenuhi sekaligus pada baris yang sama**:
  1. nama berkas persis `tests_hermetik_bagian_09.py`;
  2. pasangan yang cocok adalah nilai awal `0` dan akhir `50` (kelompok tangkap pola, bukan literal di kode penjaga);
  3. baris memuat dua pasangan lanjutan fikstur `(2, 60)` dan `(4, 70)`;
  4. baris memuat putaran fiksturnya `for mnt, bpm in`.
- Di luar kombinasi itu, temuan dicatat seperti semula. Pola label berpetik dan pola perbandingan batas stres **tidak diubah sama sekali**; tidak ada pelonggaran untuk berkas hermetik secara umum dan tidak ada pengecualian tuple di berkas lain. Fikstur H71 di `tests_hermetik_bagian_09.py:519` **tidak diubah** (SHA berkas itu berubah ronde ini hanya karena penjaga `__main__` dipindah ke bagian 10 — lihat Bagian 2; baris fiksturnya byte-identik).

**Uji mutasi dua arah** (skrip sementara di luar proyek; suntikan ke berkas produksi `stres_resiliensi.py` dan ke berkas H71, selalu dipulihkan byte-per-byte dengan verifikasi SHA-256; log `hidden_files/d190_mutasi_t03.log`, vonis akhir `MUTASI_T03_SEMUA_OK`):

| Keadaan | Hasil |
|---|---|
| (i) label stres tunggal berpetik `"Tinggi"` disuntik di modul produksi | T03 **FAIL** tertangkap (1 temuan label hardcoded) |
| (ii) tuple rentang stres nyata `(51, 75)` di modul produksi | T03 **FAIL** tertangkap; suntikan kedua `(0, 25)` juga **FAIL** |
| (iii-a) baris fikstur H71 persis sama di berkas produksi lain | T03 **FAIL** tertangkap (nama berkas bukan berkas H71) |
| (iii-b) tuple `(0, 50)` tunggal tanpa konteks di `tests_hermetik_bagian_09.py` sendiri | T03 **FAIL** tertangkap (konteks lengkap tidak ada) |
| (iv) keadaan bersih akhir | T03 **PASS**, 0 temuan |

## 2. Bagian 2 — T113: invarian dinamis dua lapis + penanganan selisihVonisBerkas

**Yang dikerjakan:**

- `tests_pipeline_bagian_23.py` (508 -> 574 baris): dokstring + sub-cek T113 ditulis ulang sesuai mandat; fungsi pembantu invarian ditempatkan di `tests_pipeline_bagian_34.py` (138 -> 261 baris) karena bagian 23 mencapai batas baris — nama dimuat ke ruang nama facade yang sama dan dipakai `test_t113` saat dipanggil.
- **Sub-cek yang DIGANTI:**
  1. "himpunan terbit persis 11 pola (… W18 …)" -> **invarian (a) + invarian (b)** di bawah.
  2. Pin `len(blok["pola"]) == 11` pada sub-cek "setiap pola terbit" -> panjang daftar == `jumlahTerbit` blok sendiri (turunan live); sub-cek itu juga ditambah syarat ESS >= 20.
  3. Syarat `selisihVonisBerkas == []` **dicabut** (lihat penanganan selisih di bawah).
  4. Klausul hitungan pada sub-cek "pola ditahan tanpa klaim" yang menyamakan (ditahan gerbang + ambang lama) dengan jumlah vonis berkas DITAHAN: klausul itu terbukti bentuk lain dari syarat selisih kosong (selisih W18 membuat ruas kiri 20 vs ruas kanan 19 — fakta diperiksa langsung dari berkas vonis: 11 TERBIT / 19 DITAHAN, dan daftar TERBIT berkas persis 10 pola live + W18). Diganti invarian konsistensi internal yang tetap sah pada data hidup: gerbang + ambang lama + belum diperiksa + stabilitas == `jumlahDitahan` live, dan tiap hitungan kategori == panjang daftar id-nya.
- **Sub-cek yang PERTAHANKAN apa adanya:** bentuk blok + konsistensi hitungan turunan live; kesepakatan tiga arah W08; kalimat/kutipan W08 berangka live; W15b/W17:resting_hr mengikuti vonis live; pola tertahan tanpa klaim (daftar id saja); snapshot tersimpan identik (id + entri W08); keluarga P utuh tanpa regresi.

**Desain invarian (a)** — `_cek_invarian_a(blok_live, blok_simpan)` di `tests_pipeline_bagian_34.py`: tupel per pola terbit `(id, arah, kekuatan, SK ESS, pFdr)` — arah diturunkan dari tanda kekuatan (pola tidak membawa medan arah tersendiri; tanda rho adalah arahnya) — dari blok `polaWawasan` di `snapshot.json` tersimpan wajib **identik persis** (daftar terurut id) dengan tupel dari hitung-ulang segar `pola_wawasan.compute_block` atas `history.db` yang sama. Hasil live ronde ini: 10 tupel identik persis.

**Desain invarian (b)** — `_cek_invarian_b(blok)` di berkas yang sama: setiap pola terbit diverifikasi terhadap aturan gerbang **yang diturunkan persis dari kode modulnya, tanpa ambang karangan**:

| Aturan | Nilai | Sumber kode |
|---|---|---|
| ESS memadai | `jumlahPasanganEfektif >= 20` | `periksa_pola.N_EFEKTIF_MIN = 20` |
| SK tidak menyentuh nol | SK 95% ESS terbentuk dan tidak memuat 0 | aturan gerbang di `periksa_pola.gerbang_dari_pasangan` |
| pFdr lolos FDR | `pFdr < 0,05` | `periksa_pola.ALPHA_FDR = 0.05` |
| Pembagi FDR terkunci | blok + lensa memuat 30; konstanta keluarga 30 dan gabungan 47 selaras antar-modul; jumlah pola W terdaftar (jumlahDiuji) == 30 | `pola_wawasan.M_W_TERKUNCI = 30`, `M_TOTAL_TERKUNCI = 47`; `periksa_pola.M_W_TERKUNCI / M_TOTAL_TERKUNCI` |
| Ambang lama | `|rho| >= 0,30` dan `n >= 20` | `pola_wawasan.SPEARMAN_MIN / N_MIN` |
| Stabilitas sekuensial | pola terbit tidak tercatat ditahan-stabilitas; dan (tercatat `pernahTerbit` di registri evaluasi) atau lolos `_lolos_stabilitas` atas state termasuk evaluasi kini (>= 2 evaluasi berjarak >= 7 hari atau q <= 0,025) | `periksa_pola._lolos_stabilitas` + `REGISTRI_EVALUASI_POLA.json` (D173-G) |

Aturan-aturan itu memang sudah ditegakkan di dalam `compute_block`/`terapkan_penegakan_wawasan` sendiri; invarian (b) memverifikasi **properti keluarannya** terhadap aturan terdaftar itu, persis sebagaimana dimandatkan.

**Penanganan sub-cek selisihVonisBerkas (E-36) — eksplisit:** fakta atas data kini (diperiksa langsung): `compute_block` memberi 30 diuji / 10 terbit / 20 ditahan, W18 berstatus DITAHAN GERBANG STATISTIK, dan blok memuat `selisihVonisBerkas = [{W18: berkas TERBIT, hitung-ulang DITAHAN GERBANG STATISTIK}]` — sama persis dengan blok di snapshot #87. Penanganan: selisih **tetap tercantum terbuka** di blok; T113 kini menilai **konsistensi pencantumannya** lewat sub-cek baru (himpunan id selisih == himpunan id yang vonis berkasnya memang berbeda dari status live, dan medan `vonisBerkas` tiap entri cocok dengan berkas vonis) — **bukan lagi syarat FAIL atas kekosongannya**. Berkas vonis TIDAK diubah dan TIDAK dinilai ulang (SI-07 ditolak).

**Uji mutasi invarian** (log `hidden_files/d190_mutasi_t113.log`, vonis `MUTASI_T113_SEMUA_OK`, 7/7):

| Keadaan | Hasil |
|---|---|
| (i) kekuatan W08 digeser +0,05 dan pFdr W03 digeser pada SALINAN blok snapshot | invarian (a) **FAIL** tertangkap (tupel berbeda) |
| (ii-a) SK pola terbit diubah menyentuh nol | invarian (b) **FAIL** |
| (ii-b) pFdr pola terbit diubah 0,50 | invarian (b) **FAIL** |
| (ii-c) ESS pola terbit diubah 12 | invarian (b) **FAIL** |
| (iii) keadaan asli | invarian (a) OK, invarian (b) OK, T113 utuh **PASS** (11 sub-cek) |

## 3. Fikstur hermetik baru H72 — penguncian tetap pindah ke data rekaan

**Berkas baru** `tests_hermetik_bagian_10.py` (141 baris), didaftarkan pada facade `tests_hermetik.py` mengikuti pola bagian yang ada; penjaga `__main__` dipindah dari akhir bagian 09 ke akhir bagian 10 (penjaga di tengah rangkaian akan menghentikan pemuatan facade sebelum bagian 10 terbaca; isi tes bagian 09 tidak berubah selain catatan pemindahan itu).

**Desain fikstur:** basis data SQLite rekaan deterministik — 70 hari berurutan (2026-01-01 s.d. 2026-03-11), generator acak berpembenihan tetap (20261206). Napas tidur digambar lebih dulu tiap hari; HRV diturunkan darinya berlawanan arah kuat dan detak istirahat searah kuat (plus derau kecil dari generator yang sama); seluruh metrik lain konstan (korelasinya tidak terhitung) dan tabel aktivitas kosong. Hitungan dijalankan lewat jalur resmi `pola_wawasan.compute_block` dengan `terbit_sebelumnya=set()`, pembandingan berkas vonis dimatikan eksplisit (`berkas_vonis=False`), dan registri evaluasi diarahkan ke berkas sementara — fikstur tidak menyentuh data/berkas hidup apa pun.

**Angka patokan (hasil hitungan kode atas fikstur ini, BUKAN karangan):**

- jumlah diuji **30**, terbit **2**, ditahan **28**;
- daftar ID terbit beku: **W05a, W05b** (W05b kekuatan -0,97, SK [-0,98, -0,96]; W05a +0,95, SK [0,92, 0,97]; keduanya pFdr 0,0, n 70, ESS 69,2/68,4);
- **bukti determinisme:** H72 membangun fikstur + menghitung **dua kali** di dalam tes yang sama dan menuntut tupel pola + ketiga hitungan identik persis — lulus pada kedua jalan suite hermetik ronde ini.

## 4. Penutupan E-36

Sesudah invarian + fikstur + mutasi terbukti, E-36 ditandai **TERTUTUP PENUH**:

- `docs/learning/ERROR_REGISTRY.json`: entri E-36 — `status_pengawal` `aktif` -> **`penuh`**; teks pengawal ditambah resolusi lengkap D190-G (invarian dinamis dua lapis T113 + fikstur beku hermetik H72 + bukti mutasi; hitung-ulang live menang permanen D138-G; penilaian ulang SI-07 DITOLAK user sehingga berkas vonis tidak lagi digerbangi terhadap data hidup); `rujukan` diperluas (D190-G, pesan ini, berkas tes + log mutasi); `dicatat_oleh` diisi `verification-gate` (entri lama tidak memuat medan itu).
- `docs/learning/ERROR_REGISTRY.md`: diregenerasi lewat jalur resmi `learning_cycle.py registry` dari JSON di atas.
- **Status akhir yang dikutip persis:** JSON `"status_pengawal": "penuh"`; MD kolom Status pengawal E-36 = **`penuh`**, dengan teks pengawal memuat "TERTUTUP PENUH (D190-G, 2026-12-06, MSG-GBG-20261206-009)".

## 5. Suite, manifes, batas baris, isolasi

- **tests_pipeline.py: 163/163 PASS, exit 0** (sebelum perubahan ronde ini 161 PASS / 2 FAIL — T03 + T113; jalan penutup ranAt 2026-12-06T12:10:44 WIB; log `hidden_files/d190_pipeline.log` + `d190_pipeline.json`).
- **tests_hermetik.py: 92/92 PASS, exit 0** (sebelumnya 91/91; tambahan tunggal H72; log `hidden_files/d190_hermetik.log`).
- **Manifes:** berkas berubah diperbarui sidiknya + berkas baru `tests_hermetik_bagian_10.py` didaftarkan ke `CODE_FILES` di `deploy_tools.py` (ditanam pada baris yang sama — jumlah baris berkas tetap 598) lalu `python3 deploy_tools.py write-manifest` resmi: **192 -> 193 berkas**; sidik integritas `deploy_tools.py` di `tool_integrity.json` diperbarui lewat jalur resmi yang didokumentasikan `close_round_gate.py` (sidik baru `b69f13d4b726…`; `close_round_gate.py` tidak berubah `8645e1e02b89…`); **`python3 deploy_tools.py check-manifest` exit 0** ("manifest OK — kode sesuai deploy terakhir").
- **Batas baris (<= 600):** tests_pipeline_bagian_04.py 471; tests_pipeline_bagian_23.py 574; tests_pipeline_bagian_34.py 261; tests_hermetik_bagian_09.py 594; tests_hermetik_bagian_10.py 141; tests_hermetik.py 29; deploy_tools.py 598. Tidak ada berkas yang diubah melebihi batas.
- **Isolasi:** salinan `snapshot.json` tetap `e5ae9826…` (v10/62 kunci, #87) dan `config.json` tetap `1179c0e5…` (v12) — tidak berubah sepanjang bagian ini; tidak ada sinkron dijalankan. Produksi `~/workspace/garmin_base/` pada akhir pekerjaan: snapshot.json `51d9331b…`, history.db `d875fc99…`, config.json `b9f71ac9…`, code_manifest.json `1396c079…` — **identik baseline Entri 136-G**; produksi + `~/workspace/ts-spaces/` tidak disentuh/ditulis sama sekali.
- **Tidak dikerjakan bagian ini (jatah penutup MSG-GBG-20261206-010):** gerbang deploy penuh, close_round_gate, dan keenam pemeriksaan Bagian 4 D190-G.

## 6. Daftar perubahan kontrak tes ronde ini (hanya yang diizinkan D190-G)

| # | Perubahan | Izin |
|---|---|---|
| 1 | T03: pengecualian konteks fikstur H71 yang presisi (berkas + pasangan awal 0/50 + dua pasangan lanjutan + putaran menit/detak pada baris yang sama) untuk pola rentang saja | D190-G Bagian 1 (preseden D185-G/E-32) |
| 2 | T113: sub-cek himpunan terbit beku 11 pola -> invarian dinamis dua lapis (a) identitas tupel snapshot vs hitung-ulang + (b) aturan gerbang terdaftar | D190-G Bagian 2 (preseden D182-G/R-DEV-07) |
| 3 | T113: pin hitungan 11 pada sub-cek "setiap pola terbit" -> turunan live `jumlahTerbit` blok (+ syarat ESS >= 20 pada sub-cek yang sama) | D190-G Bagian 2 (bagian dari penggantian count beku) |
| 4 | T113: syarat `selisihVonisBerkas == []` dicabut -> sub-cek konsistensi pencantuman selisih (E-36) | D190-G Bagian 2 (penanganan E-36 eksplisit) |
| 5 | T113: klausul hitungan sub-cek pola-ditahan yang menyamakan kategori live dengan jumlah vonis berkas DITAHAN (bentuk lain syarat selisih kosong; terbukti 20 vs 19 oleh selisih W18) -> invarian konsistensi internal kategori penegakan vs `jumlahDitahan` live | D190-G Bagian 2 (konsekuensi langsung butir 4; dilaporkan eksplisit di sini dan di Bagian 2) |
| 6 | H72 BARU di tests_hermetik (fikstur sintetis beku pola_wawasan; patokan 30 diuji / W05a+W05b terbit / 28 ditahan) + facade bagian 10 + pendaftaran manifes berkas barunya | D190-G Bagian 2 |
| 7 | Penjaga `__main__` facade hermetik dipindah dari akhir bagian 09 ke akhir bagian 10 (mekanis, tanpa perubahan isi tes) | Konsekuensi teknis butir 6 |

Tidak ada perubahan lain: tidak ada rumus/ambang/statistik yang diubah di `pola_wawasan.py`, `periksa_pola.py`, atau modul produksi mana pun; tidak ada penilaian ulang SI-07; tidak ada nilai acuan/fakta yang digeser untuk membuat tes lulus; berkas vonis `PENILAIAN_GERBANG.json` tidak diubah.

## 7. Pencatatan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d190g-bagian12-verification-gate-20261206`, pesan MSG-GBG-20261206-009) diikuti regenerasi indeks pesan (`learning_cycle.py indeks-pesan`) sesuai prosedur proyek, sehingga baris MSG-GBG-20261206-009 tampil di `docs/learning/INDEKS_PESAN.md`.
