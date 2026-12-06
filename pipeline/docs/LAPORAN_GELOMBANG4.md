# LAPORAN STEP — Gelombang 4 Graph: Pensiun Tes Lama + Perbaikan Audit Algoritma + 5 Keputusan User

- **Kapan:** Rabu, 2026-12-02, ±02:20–02:45 WIB (di luar jendela D12).
- **Wilayah:** HANYA salinan `~/workspace/garmin_base_graph/` + cadangan baru `~/workspace/garmin_base_graph_backup_wave4_pre/`. Produksi `garmin_base` tidak disentuh; Space tidak disentuh (integrasi tampilan lewat `docs/SPEC_UI_GELOMBANG4.md`).
- **Cadangan pra-bangun:** 941 berkas (di luar `__pycache__`), gabungan SHA-256 `dd842bcf…` identik sumber↔cadangan. Garis dasar suite pra-bangun: 97 PASS / 5 FAIL (kelimanya tes cara lama).
- **Keputusan yang dilaksanakan:** D75-G (pensiun tes), D76-G (basis beban tetap), D77-G (rentang hutang + saldo beku), D78-G (kalimat deviasi jujur + tingkat tengah), D79-G (satu patokan kebiasaan), D80-G (label beban jujur + strain), D81-G (kelengkapan jujur + bahasa awam), D82-G (bulanan kanonis median), D83-G (perbaikan laten), D84-G (jembatan Lapisan 3 + ambang klaim).

## 1) Ringkasan perubahan (bahasa awam)

1. **Lima tes lama resmi pensiun.** Tes-tes itu mengunci cara lama "Ambient Strain" yang sudah dimatikan gelombang lalu; mempertahankannya membuat pemeriksaan selamanya gagal. Jejak pensiun dan peta penggantinya tertulis di kode tes dan di DECISIONS (D75-G) — tidak hilang diam-diam.
2. **Kartu "semua normal" tidak lagi bisa salah fakta.** Dulu kartu itu selalu menulis "0 sinyal menyimpang" walau sebenarnya ada sinyal yang sedang memburuk — salah pada 18 dari 62 hari. Sekarang kalimatnya memakai hitungan sebenarnya, ada tingkat tengah baru **"sedang dipantau"** untuk sinyal yang memburuk tapi belum menetap, dan bila data pembanding belum cukup, kartu berkata datanya masih dikumpulkan — bukan "baik". Hasil hitung ulang 62 hari: **0 hari salah**.
3. **Hutang tidur kini ditampilkan sebagai rentang jujur: sekitar 36–109 jam.** Angka tunggal lama (66,85 jam) sangat bergantung pada satu tetapan yang tidak punya dasar pengukuran; sekarang tiga kecepatan luruh dihitung dan rentangnya ditampilkan. Nilai model yang dipakai aplikasi (67,0 jam) tetap ada dan tetap menjadi dasar skenario 7 hari. Terkait: malam tanpa catatan tidur tidak lagi diam-diam mengurangi saldo hutang.
4. **Sebelas hari pertama tidak lagi berpura-pura "seimbang sempurna".** Dulu hari dengan riwayat beban terlalu sedikit diberi angka pengganti 1,0 yang terlihat seperti hasil ukur. Sekarang hari seperti itu berlabel **"belum cukup data"**.
5. **Satu patokan kebiasaan yang sama di semua kartu.** Angka pembanding detak istirahat untuk 1 Des kini 51 di kedua kartu (dulu 52 vs 51), dan angka kebiasaan selalu dihitung ulang dari data terbaru setiap snapshot dibuat, sehingga revisi data Garmin tidak menyisakan angka ganda yang berbeda (kasus stres 21 vs 34 tidak bisa berulang dari jalur ini).
6. **Ringkasan bulanan memakai satu definisi: nilai tengah.** Blok bulanan kini juga memuat langkah. Tren langkah berubah menjadi lebih jujur: Okt 3.569 -> Nov 2.922 langkah (nilai tengah); cara lama (rata-rata) menyembunyikan penurunan ini (5.311 -> 5.250). Versi rata-rata lama tetap tersimpan utuh dengan nama jelas "warisan" agar tidak tertukar.
7. **Jembatan riwayat penuh untuk chat diperkuat.** Pertanyaan seperti "tahun ini", "rekor", "bandingkan", "kapan terakhir" kini punya kontrak tertulis: wajib dijawab dari hasil pencarian riwayat (perintah pencariannya kini lengkap, termasuk tren, banding, dan sebaran aktivitas), dan bila hasil pencarian tidak ada, AI wajib berkata belum bisa memeriksa — bukan mengarang. Klaim hubungan antarhari (mis. tidur memengaruhi HRV) kini butuh minimal 20 pasangan hari.
8. **Bahasa tampilan dibersihkan dari sumbernya.** Contoh: "perkiraan stres bergeser 98 menit dari biasanya" (dulu kalimat penuh jargon), "nilai tengah hari kerja/akhir pekan", label rekor "Detak jantung istirahat terendah", dan label status olahraga kini disertai arti awamnya ("Primed (siap beraktivitas penuh)").
9. **Malam tanpa catatan tidur tidak lagi dihitung 0 jam.** Dua malam seperti itu kini tercatat jujur sebagai "tidak ada data" pada bagian cakupannya.

## 2) Kode/komponen yang berubah

| Berkas | Perubahan |
|---|---|
| `tests_pipeline.py` | Pensiun T27/T28/T31/T32/T33 (+ helper fixture khususnya) dengan blok jejak; kontrak T24/T48/T55/R04 diselaraskan mengikuti perbaikan yang disetujui (tercatat terbuka di kode); 12 tes baru T65–T76 |
| `insight_engine.py` | FIX-1: kalimat deviasi dari hitungan sebenarnya, tingkat "sedang dipantau", gerbang data belum cukup; item skenario membawa rentang hutang sebagai konteks |
| `wave1_features.py` | FIX-2: `rentangHutangJam` + `hutangTeks`; saldo beku pada malam kosong; saringan kelayakan bersama untuk jendela F01; label jendela F02 (malam tercatat dari–sampai) |
| `strain_recovery.py` | FIX-3: acwr None + label "belum cukup data" + metode tercatat; penempelan label dua sumbu; batas detak 200 di jalur beban; statistik 48 jam tahan data ekstrem; penanda cakupan (cakupanLabel, hari parsial) |
| `completeness.py` | Malam kosong = komponen NULL (bukan 0/24 jam); dua teks penanda diganti bahasa awam |
| `build_snapshot.py` | Blok bulanan + langkah + jumlah valid per metrik; layers memakai definisi kanonis + `monthlyAveragesLegacy`; hitung ulang baseline dari data terkini; fallback nilai 0 sah; label asal rentang HRV; zona konversi dari zona akun |
| `history_store.py` | Label rekor detak istirahat berbahasa awam (generator) |
| `query_history.py` | `--month` & `--range` memakai nilai tengah; perintah baru `--tren`/`--banding`/`--distribusi`; peta label rekor diselaraskan |
| `ai_guardrails.py` | Jenis ambang baru "relasi" (20 pasangan); sub-blok kontrak `jembatanLapisan3` (aturan lama {7, 14} tidak berubah) |
| `sports_summary.py` | Padanan awam label status pada teks aiInsight |
| `schema_contract.py` | Tingkat "sedang dipantau" sah; field langkah bulanan wajib (kontrak mengikuti generator, pola D52) |
| `DECISIONS.md` / `CHANGELOG.md` | D75-G..D84-G; Entri 32-G |
| `history.db` (salinan) | Tabel kelengkapan dihitung ulang sekali tanpa pengambilan data (fetch=False): 2 malam kosong menjadi NULL; derived baseline tersimpan dihitung ulang oleh pembangunan snapshot dari data harian terkini (jumlah baris sama) |
| `snapshot.json` (salinan) | Diregenerasi: 519.972 byte, schemaVersion tetap 7, asOf 2026-12-01T21:29:40+07:00 |

Config TIDAK berubah (tetap v8; kalibrasi beku 195/200/7,0/8 utuh). `sync.py` TIDAK dijalankan. Berkas tim audit chat AI (`audit_ai_*`) tidak disentuh; mesin penghubung kejadian tidak dibangun (Gelombang 5, menunggu keputusan user).

## 3) Tes baru yang ditambahkan (Diagnostik pipeline)

| ID | Nama |
|---|---|
| T65 | Beban luar olahraga: olahraga tercatat dikeluarkan dari penilaian (cakupan pensiun T28) |
| T66 | followup: matriks 7 keadaan keputusan susulan (P-T01 — modul ini sebelumnya 0 tes) |
| T67 | Agregat bulanan median + nValid per metrik (P-T02) |
| T68 | banding_periode median + n konsisten (P-T03) |
| T69 | CLI --range memakai median + n (P-T04) |
| T70 | Zona HR olahraga berbobot waktu (P-T05) |
| T71 | Fallback atAGlance menjaga nilai 0 sah (P-T06) |
| T72 | Penyeimbang wawasan: HRV baik + BB/tidur tertinggal -> perhatian (P-T07) |
| T73 | FIX-1 kalimat deviasi jujur + tingkat tengah; FIX-2 rentang hutang + saldo beku |
| T74 | FIX-3 label "belum cukup data" + statistik beban robust + batas detak 200 |
| T75 | Ambang relasi antarhari 20 + kontrak jembatan Lapisan 3 |
| T76 | Kelengkapan: tidur kosong = NULL jujur + penanda bahasa awam |

## 4) Hasil "Jalankan semua tes"

- **Suite pipeline salinan: 109 PASS / 0 WARN / 0 FAIL** (dari garis dasar 97 PASS / 5 FAIL; 97 tes lama aktif semuanya PASS + 12 tes baru PASS).
- **Kontrak skema snapshot: 0 pelanggaran** (SC01 di dalam suite).
- Blok `ambientStrain` cara baru **identik byte-per-byte** dengan snapshot pra-gelombang (dibuktikan pada asOf yang sama persis).
- Tabel `daily` & `activities` di basis data salinan: sidik isi **identik sebelum/sesudah** regenerasi (pengambilan baca-saja helper tidak mengubah nilai apa pun). Integritas basis data: ok.
- Produksi terverifikasi tidak berubah: `history.db` a21dc6c0…, `snapshot.json` 29bf972f….

Angka kunci sebelum -> sesudah:
- Hari berkalimat salah pada kartu deviasi: **18 -> 0** (dari 62 hari).
- Hutang tidur: angka tunggal 66,85 jam -> **rentang 35,84–109,08 jam** (model 67,0 jam).
- Hari beban berpura-pura seimbang: **11 hari -> berlabel "belum cukup data"**.
- Tren langkah bulanan (nilai tengah): **Okt 3.569 -> Nov 2.922** (rata-rata lama: 5.311 -> 5.250).
- Patokan detak istirahat 1 Des: F01 **52 -> 51**, kini sama dengan kartu baseline.
- Skenario hutang 7 hari (tetap nilai model): 67,0 -> **47,38 jam** (tidur 8 jam) / **67,99 jam** (pola berlanjut).

## 5) Langkah pengujian manual untuk user

1. Buka Diagnostik di Space salinan sesudah agen utama memasang spek UI Gelombang 4: jumlah tes pipeline yang tertanam menjadi 109, semua PASS.
2. Periksa kartu Tidur: hutang tidur tampil sebagai rentang "sekitar 36–109 jam", bukan angka tunggal 66,85.
3. Tanya AI (sesudah pengawatan spek): "kapan terakhir HRV saya di atas 90?" atau "bagaimana tren langkah tahun ini?" — jawaban harus menyebut hasil pencarian riwayat; bila tidak ada hasil, AI harus berkata belum bisa memeriksa.
4. Periksa kartu Beban (Physical Strain) untuk hari-hari awal Oktober: label "belum cukup data", bukan angka 1,0.

## 6) Risiko, batasan, dan keputusan yang perlu user tahu

- **Tiga kontrak tes lama diselaraskan** mengikuti perbaikan yang user setujui (bukan dilemahkan diam-diam; semuanya tercatat di kode + DECISIONS): T24 (aturan penempelan label dua sumbu — kasus lama menjadi cek negatif), T48 (jumlah hari jendela kini dihitung dari saringan, bukan konstanta 28), T55 (daftar tingkat dikenal ditambah "sedang dipantau"), R04 (teks label mengikuti generator baru; nilai & tanggal acuan tetap).
- **Blok layers berganti definisi**: `layers.monthlyAggregates` kini median (sama dengan blok utama); versi rata-rata lama ada di `layers.monthlyAveragesLegacy`. Konsumen Space yang membaca field rata-rata dari layers harus diarahkan ulang — dirinci di SPEC_UI_GELOMBANG4.md.
- **CLI --month berubah bentuk** (field median, bukan rata-rata) — pengawatan chat di Space perlu menyesuaikan (SPEC).
- Snapshot diregenerasi dengan asOf disamakan ke run sinkron terakhir (2026-12-01T21:29:40+07:00) agar blok ambient stabil; pengambilan baca-saja helper tetap terjadi seperti gelombang sebelumnya dan terverifikasi tidak mengubah nilai tabel harian/aktivitas.
- Batas yang tetap tidak bisa diperbaiki dari data saat ini (dari audit, tidak berubah): riwayat jam tidur sebelum 18 Nov kosong, lama pakai jam tidak terekam, label RPE/sakit butuh masukan baru.
- Belum dikerjakan (menunggu keputusan user — Gelombang 5): berkas konteks chat terpisah + anggaran token, blok penghubung kejadian live, pemeriksa angka sesudah jawaban, pencatatan waktu jawab.
