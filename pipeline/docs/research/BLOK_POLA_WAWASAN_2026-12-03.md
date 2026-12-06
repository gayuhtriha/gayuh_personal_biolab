# Blok Snapshot Keluarga W: Jalur Penegakan Gerbang Dibangun (Tahap 1, D138-G)

**Tanggal:** 2026-12-03 (±10:00–10:15 WIB)
**Penanggung jawab:** AI Engineer & Insight + Computation
**Pelaksana:** koordinator pelaksana di bawah piagam mereka
**Koordinator akhir:** Muse agen induk (D133-G)
**Keputusan user:** d1, 2026-12-03 09:56 WIB — "Tampilkan W08 di aplikasi (blok + kartu baru)"
**Pesan:** MSG-GBG-20261203-022 (LEARNING_SHARE, dari AI Engineer & Insight)

## 1. Latar: mengapa jalur ini harus dibangun

Konfirmasi W08 (E-28, D137-G) membuktikan tidak ada satu pun jalur kode yang membaca status TERBIT dari `PENILAIAN_GERBANG.json` ke pembangun snapshot — keluarga W hanya hidup di dokumen riset, dan janji D135-G "terbit pada pembangunan snapshot berikutnya" bertumpu pada asumsi yang salah (pola audit P-2 + P-3). Ronde ini membangun jalur penegakan itu dengan benar, meniru pola keluarga P (`penghubung_kejadian.compute_block()` menegakkan gerbang atas pasangannya sendiri dari `history.db`, penegakan-keras D109-G).

## 2. Yang dibangun

### 2.1 Modul baru `pola_wawasan.py`

Blok snapshot `polaWawasan` (aditif, `schemaVersion` tetap 7), dihitung dari `history.db` pada pembangunan snapshot:

- **Penegakan live, bukan vonis berkas.** `compute_block()` memanggil `periksa_pola.gerbang_wawasan()` LANGSUNG atas data. `PENILAIAN_GERBANG.json` hanya dibaca sebagai PEMBANDING (`vonis_berkas()`): bila vonis berkas (TERBIT/DITAHAN) berselisih dengan hitung-ulang live, hitung-ulang menang, selisih tercantum terbuka di kunci `selisihVonisBerkas`, dan — pada jalur `build_snapshot` resmi (`rekam_selisih=True`) — dicatat sebagai temuan ke registri (`rekam_selisih_ke_registri`, pencegahan ganda untuk entri terbuka yang sama, gagal-lunak: kegagalan catat tidak pernah menggagalkan pembangunan blok).
- **Aturan terbit (D138-G).** Lolos gerbang statistik (selang kepercayaan 95% tidak menyentuh 0 DAN nilai-p sesudah koreksi FDR dalam keluarga 30 uji < 0,05) DAN ambang lama (|Spearman| ≥ 0,30 dan n pasangan ≥ 20; preseden P2b). Semantik gerbang-tidak-tersedia mengikuti D109-G: pola baru "BELUM DIPERIKSA" dan tertahan; pola yang sudah terbit sebelumnya tidak dicabut oleh ketiadaan gerbang.
- **Urutan klasifikasi** (ditetapkan ronde ini, dicatat di modul): gerbang-tidak-tersedia dulu → data tipis (n < 20 / rho tidak terhitung) → gagal gerbang → ambang lama. Gagal gerbang mendahului ambang |rho| dengan sengaja: agar W15b dilaporkan dengan alasan gerbangnya (selang menyentuh 0) dan W17:resting_hr dengan gugur FDR (0,057), sekalipun |rho| keduanya juga di bawah 0,30.
- **Isi blok.** Hanya pola yang lolos yang diterbitkan, masing-masing dengan label bahasa awam + kalimat awam (arah kalimat diturunkan dari tanda rho pada saat pembangunan — pasangan `kalimat_pos`/`kalimat_neg` eksplisit untuk ke-30 pola W, sehingga pembalikan tanda di masa depan tidak membalik makna) + angka (rho, SK95, pFdr 4 desimal, n) + keterangan asal (temuan Laporan Wawasan Pertama). Pola ditahan TIDAK menerbitkan klaimnya: hanya jumlah + daftar id per kategori penegakan di `penegakanGerbang`.
- **Blok W terpisah dari penghubungKejadian**, tidak dicampur (alasan metodis: P5 — uji banding-kelompok atas hubungan yang sama dengan W08 — gagal gerbang; satu blok akan memuat dua vonis yang berselisih).

### 2.2 Penyambungan

- `build_snapshot.py`: `snap["polaWawasan"]` tepat sesudah blok penghubungKejadian, pola `try/except` → `WARN` yang sama, dengan `rekam_selisih=True`.
- `schema_contract.py`: validator aditif-opsional `_validasi_pola_wawasan()` — snapshot lama tanpa blok tetap sah; bila ada, hitungan konsisten, kata wajib persis, setiap pola terbit memenuhi ambang (|kekuatan| ≥ 0,30, n ≥ 20) DAN gerbang (SK95 tidak menyentuh 0, pFdr < 0,05) serta membawa kutipan kata wajib + kalimat eksplisit; daftar id per kategori konsisten dengan jumlahnya; pesan pelanggaran mencantumkan id pola. Helper dapat dipanggil langsung oleh tes.
- `deploy_tools.py`: `pola_wawasan.py` terdaftar di `CODE_FILES`; manifes diregenerasi — **49 berkas, check OK**.

## 3. Hasil live (data 64 hari, 2026-10-01 s.d. 2026-12-03)

| Ukuran | Nilai |
|---|---|
| Pola diuji | 30 |
| Pola terbit | 11 — W03, W05a, W05b, W07b, W08, W09, W10, W11, W14, W18, W21 |
| Pola ditahan | 19 — semuanya gagal gerbang; 0 ambang lama; 0 belum diperiksa |
| Selisih vonis berkas vs hitung-ulang | kosong (vonis berkas identik dengan hitung-ulang) |

**W08 terbit dengan angka persis terverifikasi:** n=62, rho −0,34, SK [−0,54, −0,10], pFdr 0,0215. Kalimat: "Hari dengan stres puncak cenderung diikuti tidur malam sesudahnya yang lebih pendek." Kutipan: "Ini pola yang berulang di datamu: Hari dengan stres puncak cenderung diikuti tidur malam sesudahnya yang lebih pendek. (dari 62 pasangan hari)." Asal: Laporan Wawasan Pertama, temuan 1.13.

**Tetap ditahan:** W15b (n=29, rho −0,22, SK [−0,54, 0,16] menyentuh 0, pFdr 0,434) dan W17:resting_hr (n=64, rho −0,28, SK [−0,50, −0,04], pFdr 0,057 — gugur FDR) — keduanya di `idDitahanGerbang`.

## 4. Tes

- **T113** (live, 8 cek): bentuk blok + hitungan 30/11/19; himpunan terbit persis 11; W08 berangka persis + kalimat + kutipan; W15b & W17:resting_hr ditahan gerbang; setiap pola terbit memenuhi ambang + gerbang + kalimat eksplisit + kutipan; tertahan tanpa klaim + selisih kosong; snapshot tersimpan belum memuat blok (cek kondisional — otomatis menjadi ketat begitu blok ada di snapshot tersimpan); keluarga P utuh (10 pola, identik dengan snapshot tersimpan).
- **T114** (fixture, 4 cek): (a) vonis berkas sengaja salah (W08 DITAHAN, W15b TERBIT) → blok tetap ikut hitung-ulang + kedua selisih tercantum; pencatatan selisih ke registri terbukti pada salinan temp (2 entri baru E-29/E-30, klasifikasi penegakan-gerbang; panggilan kedua tidak menggandakan; registri asli tetap 28 entri). (b) Gerbang absen (pola T96, env venv palsu) → W08 BELUM DIPERIKSA dan tertahan, 10 pola lama dipertahankan, blok tetap terbentuk. (c) Validator kontrak: blok live 0 pelanggaran; blok buruk (W15b disisipkan sebagai terbit) melanggar ambang + gerbang (3 pelanggaran, menyebut id W15b); snapshot lama tanpa blok 0 pelanggaran.
- **Hasil suite penuh: 147/147 PASS, 0 FAIL, 0 WARN** (145 lama + T113 + T114; `ranAt` 2026-12-03T10:09:56+07:00). **Hermetik: 6/6 PASS.** Manifes 49 berkas, check OK. `cek-nomor` BERSIH.

## 5. Batas jujur

- Blok belum ada di snapshot tersimpan #62 — blok pertama kali tiba di aplikasi lewat **sinkron resmi berikutnya**. T113 berisi cek kondisional yang otomatis menjadi ketat begitu blok ada di snapshot tersimpan.
- Pembangunan snapshot utuh TIDAK dijalankan ronde ini (di luar mandat: tanpa sinkron penuh, tanpa membangun ulang snapshot). Bukti ujung-ke-ujung jalur wiring (build_snapshot → snapshot terbit) datang pada sinkron resmi berikutnya; T113 akan memverifikasinya secara ketat.
- Penutupan E-28 mengikuti **Tahap 2 (kartu UI)** — blok ada di data, belum tampil di layar.

## 6. Tidak diubah

Keluarga P (P5 tetap ditahan), pola penghubungKejadian, ambang gerbang, kontrak skema selain penambahan aditif, anchor beku, kalibrasi beku, nilai acuan, sakelar D131-G. Produksi tidak disentuh.

---

## MSG-GBG-20261203-022 — LEARNING_SHARE

**DARI:** AI Engineer & Insight
**KE:** Orchestrator (Muse) + Verification Gate + Diagnostics Supervisor
**TOPIK:** Jalur penegakan keluarga W dibangun (D138-G) — W08 kini punya jalur terbit ke snapshot
**BUKTI:** Modul `pola_wawasan.py` + wiring `build_snapshot.py` + validator `schema_contract.py` + tes T113/T114; suite 147/147 PASS, hermetik 6/6, manifes 49 berkas OK; W08 terbit berangka persis (n=62, rho −0,34, SK [−0,54, −0,10], pFdr 0,0215); W15b & W17:resting_hr tetap ditahan; selisih vonis berkas kosong.
**PEMBELAJARAN:** (1) Vonis berkas bukan instruksi — satu-satunya sumber kebenaran terbit adalah hitung-ulang live dari data pada saat pembangunan; berkas penilaian hanya pembanding, dan selisihnya adalah temuan yang tercatat, bukan kegagalan diam-diam. Ini menutup kelas kegagalan E-28 (janji D135-G yang bertumpu pada asumsi tanpa jalur kode). (2) Urutan klasifikasi penegakan penting: gagal gerbang harus mendahului ambang |rho|, kalau tidak pola seperti W15b/W17:resting_hr akan dilaporkan dengan alasan yang salah (ambang) padahal alasan yang bermakna adalah gerbangnya. (3) Tes kondisional pada snapshot tersimpan (T113) adalah pola yang benar untuk fitur yang tiba lewat sinkron berikutnya: lulus jujur hari ini, ketat otomatis besok.
**TINDAK LANJUT:** Tahap 2 — kartu UI untuk blok `polaWawasan` (Frontend QA UI/UX), sesudah laporan ronde ini. E-28 tetap aktif sampai Tahap 2 menutupnya.
**BATAS TANGGAPAN:** tidak perlu (laporan informasi).
