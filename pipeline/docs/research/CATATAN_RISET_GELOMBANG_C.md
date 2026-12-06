# CATATAN RISET — Gelombang C (M13 report_engine)

Tanggal: 2 Des 2026. Ruang lingkup: SALINAN Gayuh BioLab Graph
(`garmin_base_graph`) saja; produksi tidak disentuh.

## Yang dibangun

- `report_engine.py` — mesin PDF mandiri dari `history.db`
  (dibuka read-only `mode=ro`; tidak membaca/mengubah
  `snapshot.json`). Tiga format blueprint M13 Fase 1B:
  mingguan (pekan 7 hari), bulanan (periode 30 hari), klinis
  (Doctor Brief + lembar pertanyaan).
- `tests_frag_waveC.py` — fragment tes T102 (belum terintegrasi;
  integrasi oleh koordinator).
- Contoh nyata ketiga format untuk 2026-12-02 di
  `docs/laporan_contoh/`.

## Metode & keputusan

1. **Pustaka**: reportlab 5.1.3 + pypdf 7.2.0 dipasang ke venv
   terisolasi BARU `~/workspace/tools/report-venv` (pip terbukti
   jalan). Pipeline inti tetap murni pustaka standar; reportlab
   tidak masuk lingkungan pipeline. Cara panggil yang terbukti:
   `~/workspace/tools/report-venv/bin/python report_engine.py
   --jenis <...> --tanggal <...> --keluaran <...> --info`.
   Selain itu `python3 report_engine.py ...` juga terbukti jalan:
   skrip menjalankan ulang dirinya lewat interpreter venv bila
   reportlab tidak terimpor (jembatan meniru pola `stat_venv.py`;
   dimatikan dengan `REPORT_ENGINE_NO_REEXEC=1`, jalur diganti
   dengan `REPORT_ENGINE_VENV_PYTHON`).
2. **Grafik vektor**: semua grafik digambar dengan primitives
   reportlab (rect/line/path/circle/teks) lewat Flowable khusus —
   grafik kombinasi batang TRIMP + garis tidur/HRV (mingguan),
   sebar kuadran tidur–HRV dengan garis median (bulanan), dan
   tren HRV/RHR seluruh rentang (klinis). Bukan raster, bukan
   SVG eksternal (blueprint menyebut "grafik SVG beranotasi";
   di dalam PDF, primitives vektor reportlab adalah padanan
   langsungnya dan tetap vektor saat dicetak).
3. **Definisi jendela (terkunci di docstring + footer PDF)**:
   pekan = 7 hari berakhir pada tanggal laporan; baseline pekan
   = median 28 hari tepat sebelum pekan (dari `daily`), ditambah
   penanda posisi/z hari terakhir dari `derived_daily` bila ada;
   bulanan = **30 hari bergulir** berakhir pada tanggal laporan
   (bukan bulan kalender — diberi label jujur di halaman 1,
   karena laporan bertanggal 2 Des hanya punya 2 hari Desember);
   klinis = seluruh data tersedia sampai tanggal laporan.
4. **TRIMP/ACWR**: rumus Banister blueprint M2 dari HR rata-rata
   sesi + RHR hari itu, hrMaks 195 dari `config.json` (kalibrasi
   beku). Sesi tanpa HR rata-rata tidak dihitung (dinyatakan di
   PDF). ACWR = rata-rata TRIMP 7 hari / 28 hari (hari tanpa
   aktivitas = 0). Ini ACWR blueprint, hidup berdampingan dengan
   ACWR coupled-rolling `strain_recovery.py` (rekonsiliasi (d)
   di PROGRAM_BLUEPRINT_V2) — laporan melabeli metodenya.
5. **Korelasi bulanan**: Pearson sederhana (kode sendiri, tanpa
   pustaka) atas pasangan hari lengkap, 5 pasangan termasuk dua
   pasangan jeda 1 hari. Setiap baris WAJIB berlabel Confidence
   Guardrail blueprint (N<4 data belum cukup; 4–7 indikasi awal;
   ≥8 pola) dan teks menegaskan korelasi bukan sebab-akibat.
   Korelasi ini sengaja sederhana sesuai spesifikasi gelombang
   ("hitung korelasi sederhana dari daily") — BUKAN pola
   penghubung kejadian dan tidak melewati gerbang pingouin;
   karena itu tidak diterbitkan sebagai "pola wawasan", hanya
   sebagai tabel berlabel di laporan pribadi.
6. **Kelengkapan**: tabel `completeness` memakai status
   malam/siang proyek; pemetaan laporan dinyatakan terbuka:
   penuh = malam LENGKAP + siang STANDAR; parsial = selain itu.
7. **Narasi & saran**: templat deterministik dari angka
   terhitung (utang tidur vs kebutuhan 8 jam dari config, ACWR,
   langkah, stres, Body Battery). Tidak ada panggilan model AI.
8. **Format angka**: Indonesia (titik ribuan, koma desimal),
   tanggal lokal ("2 Des 2026"), zona Asia/Jakarta.

## Hasil contoh (2026-12-02, data nyata 63 hari)

| Format | Berkas | Halaman | Byte |
|---|---|---|---|
| Mingguan | Laporan_Mingguan_2026-12-02.pdf | 3 | 9.534 |
| Bulanan | Laporan_Bulanan_2026-12-02.pdf | 5 | 13.243 |
| Klinis | Doctor_Brief_2026-12-02.pdf | 2 | 6.620 |

Angka terverifikasi silang (tes T102 + hitung manual): rata-rata
tidur pekan 26 Nov–2 Des = 4,5 jam (112.383 detik / 7 malam);
ACWR 0,93; utang tidur pekan 24,8 jam; korelasi tidur–Body
Battery periode 30 hari r = 0,76 (N = 30, label "pola").

Tes T102: **PASS, 15/15 checks** (generate ketiga format ke
folder temp, rentang halaman 3/5/2, byte > 0 dan cocok berkas,
halaman pypdf independen == `--info`, angka tidur cocok hitungan
ulang DB, label kosong life_events/health_records tampil).

## Batas jujur

- **Tren 90 hari / 1 tahun Doctor Brief belum bisa**: data baru
  63 hari (1 Okt–2 Des 2026). Brief menampilkan rentang yang ada
  dan melabelinya; tren 1 tahun dinyatakan belum bisa di PDF.
- **MCU & life_events kosong**: `health_records` dan
  `life_events` 0 baris — ditampilkan sebagai tabel kosong
  berlabel "belum ada data MCU tercatat" dan "belum ada
  catatan", tidak dikarang. Logika tampil-bila-ada sudah
  dibangun dan akan terisi otomatis bila datanya masuk.
- **Pemisahan stres kerja vs olahraga bersifat proksi**: hanya
  membandingkan hari beraktivitas vs tanpa aktivitas dari
  `stress_avg` harian (seri waktu stres tidak tersedia di API
  jalur proyek — batas yang sama dengan Stress Decay Time M7).
  PDF menyatakan ini terang-terangan.
- **TRIMP sesi dari HR rata-rata**, bukan per titik
  `activity_series` (yang hanya menjangkau 11 dari 32 sesi);
  konsisten untuk semua sesi ber-HR, tetapi lebih kasar daripada
  TRIMP per titik. Dinyatakan di docstring.
- Halaman dikunci oleh PageBreak eksplisit (mingguan tepat 3,
  bulanan tepat 5, klinis tepat 2) — aman untuk kepadatan data
  saat ini; bila life_events/MCU mulai terisi banyak, halaman
  klinis/bulanan bisa tumbuh dan rentang halaman tes perlu
  ditinjau koordinator.
