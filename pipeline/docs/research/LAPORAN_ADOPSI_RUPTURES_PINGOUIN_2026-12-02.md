# Laporan Adopsi ruptures + pingouin ke Siklus Agen — Gayuh BioLab Graph (Salinan)

**Tanggal:** Rabu, 2 Desember 2026 (±13:30–14:05 WIB) · **Keputusan:** D108-G · **Catatan:** Entri 43-G
**Persetujuan:** user menyetujui adopsi pada 2026-12-02 13:28 WIB ("Adopsi ruptures + pingouin ke siklus agen"), menindaklanjuti uji bayangan D107-G.
**Sifat:** integrasi ke siklus analisis agen AI Engineer & Insight (pemicu D89-G) di SALINAN. Produksi tidak disentuh — hash `history.db` produksi `47f35c72…` dan `snapshot.json` `72c1b52d…` identik di awal dan akhir ronde. Cadangan pra-ronde: `~/workspace/garmin_base_graph_backup_adopsi_pre/` (SHA gabungan `f6af44cc…`, 1.250 berkas, terverifikasi sama dengan sumber saat dibuat).

---

## 1. Yang dibangun

| Modul | Isi |
|---|---|
| `stat_venv.py` | Satu-satunya jembatan ke venv statistik `~/workspace/tools/trial-venv/` (ruptures 1.1.10 + pingouin 0.7.0). Menjalankan potongan kode di interpreter venv lewat subprocess + muatan JSON. Jalur dapat diganti lewat env `GARMIN_STAT_VENV_PYTHON`. Kegagalan apa pun → pengecualian `VenvTidakTersedia` beralasan awam. |
| `titik_perubahan.py` | Pemindai titik perubahan: Pelt pada 6 seri harian (langkah, detak istirahat, HRV, durasi tidur, stres, Body Battery tertinggi), metode persis uji D107-G, dengan aturan kekokohan yang dikunci (Bagian 2). |
| `periksa_pola.py` | Gerbang statistik pingouin (Bagian 3) + penangkap pasangan penghubung (dari perhitungan `hitung_semua()` itu sendiri — definisi tidak digandakan) + rekonstruksi pasangan keluarga Wawasan Pertama persis skrip aslinya (untuk uji retroaktif). |
| Integrasi `analisis_pasca_olahraga.py` | Dua langkah siklus resmi sesudah deteksi peristiwa: pemindaian titik perubahan (temuan → peristiwa jenis ke-8 `pergeseran-pola`, masuk penanda) dan gerbang pola penghubung. Keduanya gagal-lunak. Blok snapshot `analisisPascaOlahraga` bertambah dua kunci murni-tambahan: `pergeseranPola` dan `gerbangPola` (schemaVersion tetap 7). |
| Manifes kode | `deploy_tools.py` CODE_FILES + `code_manifest.json` ditulis ulang: 33 berkas kode, check-manifest OK. |
| Piagam & sistem | `agents/ai-engineer-insight.md`: baris taksonomi `pergeseran-pola` + Mandat 7–9. `docs/SISTEM_MULTIAGEN.md`: catatan perluasan taksonomi + gerbang. |

## 2. Aturan kekokohan titik perubahan (dikunci)

(a) Titik hanya boleh dilaporkan sebagai temuan bila bertahan di **≥3 dari 5 konfigurasi** (Pelt l2 penalti 8 utama; sensitivitas l2 5/12 + rbf 2/3; segmen minimum 5 hari; tanggal titik sama persis antar-konfigurasi). (b) Titik dalam **7 hari pertama** data otomatis dicurigai artefak dan tidak boleh menjadi temuan. (c) Segmen baru **<21 hari** berstatus "sedang dipantau"; ≥21 hari "mantap". (d) Titik gugur tetap tercatat di `kandidatDitahan` beserta alasannya.

## 3. Aturan gerbang statistik pola (dikunci)

Pola lolos gerbang bila **selang kepercayaan 95% korelasi tidak menyentuh 0** DAN **nilai-p sesudah koreksi FDR (Benjamini–Hochberg) < 0,05 dalam kelompok uji siklus itu** — di samping ambang lama proyek (n≥20, per kelompok ≥8, |Spearman| ≥0,30, beda nilai tengah praktis) yang tetap berlaku. Keluarga FDR penghubung = seluruh 17 pola yang diuji siklus itu; keluarga FDR Wawasan Pertama = seluruh 30 uji statistik laporan itu.

## 4. Uji gerbang retroaktif — hasil penuh

Dijalankan atas data kini (63 hari) oleh `docs/research/gerbang_retroaktif_analisis.py`; bukti mentah `docs/research/gerbang_retroaktif_hasil.json`.

### 4.1 Penghubung kejadian — 10 dari 10 pola terbit LOLOS

| ID | Pola | Kekuatan | Selang kepercayaan 95% | p sesudah FDR | Putusan |
|---|---|---|---|---|---|
| P1b | Setelah malam yang pendek, stres hari itu cenderung lebih tinggi | −0,46 | −0,64 s.d. −0,23 | 0,000487 | LOLOS |
| P2a | Malam tidur lebih panjang sejalan HRV malam itu lebih tinggi | 0,41 | 0,18 s.d. 0,60 | 0,00218 | LOLOS |
| P3a | Hari olahraga berat → HRV malam berikutnya berubah | −0,73 | −0,83 s.d. −0,58 | 4,57×10⁻¹⁰ | LOLOS |
| P3b | Hari olahraga berat → tidur malam berikutnya berbeda | −0,60 | −0,74 s.d. −0,41 | 1,28×10⁻⁶ | LOLOS |
| P3c | Hari olahraga berat → detak istirahat esok berubah | 0,37 | 0,13 s.d. 0,57 | 0,00586 | LOLOS |
| P3d | Hari tenis → HRV malam berikutnya berubah | −0,71 | −0,83 s.d. −0,53 | 2,08×10⁻⁷ | LOLOS |
| P3e | Hari tenis → tidur malam berikutnya berbeda | −0,60 | −0,76 s.d. −0,37 | 4,26×10⁻⁵ | LOLOS |
| P3f | Hari tenis → detak istirahat esok berubah | 0,34 | 0,05 s.d. 0,57 | 0,0357 | LOLOS (tertipis) |
| P6a | Malam lebih panjang → Body Battery tertinggi hari itu lebih tinggi | 0,65 | 0,48 s.d. 0,77 | 1,25×10⁻⁷ | LOLOS |
| P6b | Malam lebih panjang → pengisian Body Battery lebih besar | 0,52 | 0,31 s.d. 0,68 | 5,09×10⁻⁵ | LOLOS |

Tidak ada pola snapshot yang gugur → tidak ada pencabutan yang perlu diusulkan ronde ini. Catatan metode: p-FDR P3a di sini 4,57×10⁻¹⁰ (keluarga 17) vs 4,0×10⁻¹¹ pada uji D107-G (keluarga 3) — perbedaan murni karena keluarga koreksi lebih besar, sesuai aturan terkunci.

### 4.2 Laporan Wawasan Pertama — 11 dari 12 pola terbit LOLOS, 1 GUGUR

| ID | Pola | Kekuatan | Selang kepercayaan 95% | p sesudah FDR | Putusan |
|---|---|---|---|---|---|
| W03 | Tidur berakhir Rabu pagi vs hari lain | −0,44 | −0,62 s.d. −0,21 | 0,00175 | LOLOS |
| W05a | Respirasi tidur → detak istirahat pagi yang sama | 0,66 | 0,49 s.d. 0,78 | 8,84×10⁻⁸ | LOLOS |
| W05b | Respirasi tidur → HRV malam yang sama | −0,81 | −0,88 s.d. −0,70 | 9,08×10⁻¹⁴ | LOLOS |
| W07b | Menit terjaga saat tidur → skor tidur | −0,34 | −0,55 s.d. −0,10 | 0,0245 | LOLOS |
| W09 | Langkah hari ini → durasi tidur malam sesudahnya | −0,45 | −0,63 s.d. −0,22 | 0,0016 | LOLOS |
| W10 | Menit intensitas → Body Battery terkuras hari yang sama | 0,57 | 0,38 s.d. 0,72 | 8,51×10⁻⁶ | LOLOS |
| W11 | Skor tidur → stres hari itu | −0,48 | −0,65 s.d. −0,26 | 0,000674 | LOLOS |
| W14 | Beban olahraga 2 hari bertumpuk → HRV malam sesudahnya | −0,38 | −0,58 s.d. −0,14 | 0,00975 | LOLOS |
| **W15b** | **Detak rata-rata olahraga: sesudah istirahat vs sesudah latihan** | **−0,22** | **−0,54 s.d. 0,16** | **0,438** | **GUGUR — selang menyentuh 0 + gagal FDR** |
| W17 | Tren waktu detak istirahat | −0,30 | −0,51 s.d. −0,05 | 0,0458 | LOLOS (tertipis) |
| W18 | Oksigen darah saat tidur → HRV malam yang sama | 0,33 | 0,09 s.d. 0,54 | 0,0274 | LOLOS |
| W21 | Durasi tidur → Body Battery terendah hari itu | 0,47 | 0,25 s.d. 0,64 | 0,000831 | LOLOS |

**Tindak lanjut W15b:** pola ini hanya hidup di dokumen riset `docs/research/LAPORAN_WAWASAN_PERTAMA.md` (Bagian 1.12 — yang sejak awal memang berlabel "bukti paling tipis"). Sesuai aturan ronde ini, dokumen itu kini memuat **catatan kaki koreksi gerbang statistik** tepat sesudah Bagian 1.12: statusnya ditahan untuk pemakaian berikutnya sampai data bertambah dan ia lolos kedua gerbang. Angka asli tidak diubah. Rekonstruksi pasangan terverifikasi setia: kekuatan indikator hasil hitung ulang −0,22, persis angka asli skrip wawasan (n kini 29 vs 28 dulu karena data bertambah sehari).

Catatan samping (informasi, bukan perubahan status): W08 (stres puncak → tidur malam sesudahnya), yang pada laporan aslinya DITAHAN oleh ambang lama, pada data kini justru lolos gerbang statistik (−0,33; selang −0,53 s.d. −0,08; p-FDR 0,028). Gerbang baru bersifat tambahan, bukan pengganti: status W08 tetap mengikuti penilaian ambang lama sampai ada siklus penemuan yang menilainya ulang secara utuh.

## 5. Siklus resmi pertama (data 63 hari, tanpa sinkron baru)

Dijalankan lewat build snapshot mandiri; gerbang sinkron terakhir (#53, manual) dipulihkan ke snapshot dari snapshot terbit sebelumnya dengan mekanisme yang sama seperti ronde-ronde sebelumnya, karena blok `syncGate`/`syncLog`/`keyInfo` memang ditulis jalur sinkron, bukan build.

- **Temuan pergeseran resmi pertama:** detak jantung istirahat, titik sesudah **19 November 2026** (segmen baru mulai 20 November), nilai tengah segmen **52,5 → 48,0** kali/menit, didukung **5 dari 5 konfigurasi**, usia segmen baru 13 hari → status **sedang dipantau**. Masuk peristiwa `pergeseran-pola` (jumlah peristiwa siklus 51 → 52) dan penanda analisis (kunci `pergeseran:detak_istirahat:2026-11-19`).
- **Kandidat yang tercatat ditahan:** Body Battery tertinggi titik 19 Nov (hanya 2 dari 5 konfigurasi — pada uji D107-G ia disebut "bukti sedang", tetapi aturan terkunci ≥3 berarti ia **bukan temuan**; ia tercatat terbuka di `pergeseranPola.kandidatDitahan`), durasi tidur titik 6 Okt (2 konfigurasi), HRV titik 6 Okt (1 konfigurasi + wilayah artefak) dan 21 Okt (1 konfigurasi).
- **Gerbang siklus ini:** 17 pola penghubung diuji, 10 lolos gerbang (persis ke-10 pola terbit), 0 pola terbit gugur.
- Perubahan snapshot lain pada build ini hanya yang bersifat waktu: `asOf`, satu sel Ambient Strain hari berjalan (siang 2 Des yang tadinya "belum berjalan" kini terhitung sebagian — data hari berjalan apa adanya), dan cap waktu `followup`/`pipelineTests`. Blok lain identik.

## 6. Tes

Tes baru (semua kelas peringatan, mengikuti pola gelombang Graph): **T93** pemindai titik perubahan (fixture sintetis membuktikan aturan ≥3 konfigurasi, penjaga artefak 7 hari walau dukungan 5 konfigurasi, status segmen muda/mantap; data nyata mengunci temuan detak istirahat + Body Battery ditahan), **T94** gerbang statistik (pola kuat sintetis lulus; pola lemah ditahan dengan alasan selang menyentuh 0; retroaktif nyata 10/10 lolos), **T95** degradasi jujur (venv disimulasikan absen lewat env: pemindai, gerbang, dan kedua langkah siklus mengembalikan tidak-tersedia + alasan tanpa pengecualian).

Hasil suite salinan sesudah adopsi: lihat Entri 43-G (angka final dari run penuh ronde ini).

## 7. Batas jujur & usulan lanjutan (Perlu Keputusan)

1. **Tampilan Space untuk `pergeseranPola`/`gerbangPola` belum dibangun** — kedua blok kini hidup di snapshot blok `analisisPascaOlahraga` dan peristiwa `pergeseran-pola` tampil lewat ringkasan peristiwa yang sudah ada; kartu khusus "Pergeseran Pola" di Space adalah usulan terpisah.
2. **Penegakan gerbang sebagai pemblokir terbit:** mulai ronde ini gerbang berjalan dan tercatat di setiap siklus; pola penghubung yang kelak gugur gerbang akan muncul di `gerbangPola.polaTerbitGugurGerbang`. Apakah kegagalan gerbang otomatis menahan pola itu dari blok `penghubungKejadian` pada sinkron berikutnya (penegakan keras) atau tetap mode catat + keputusan manual seperti ronde ini — diusulkan sebagai keputusan tersendiri sebelum ditegakkan keras, karena menyentuh kontrak penerbitan pola.
3. **W15b** menunggu data: status ditahan di dokumennya; penilaiannya ulang otomatis terjadi bila keluarga wawasan kelak diuji ulang dalam siklus penemuan.
4. Jalur garis dasar Playwright + axe-core untuk Space tetap tertahan jalur penyajian (D107-G) — tidak berubah oleh ronde ini.
