# Laporan Gelombang Cuaca + Kartu Harian — Gayuh BioLab Graph (2026-12-02)

Hanya salinan Graph. Produksi tidak disentuh (hash diverifikasi awal & akhir gelombang). Cadangan pra-gelombang: `garmin_base_graph_backup_cuaca_pre` (SHA gabungan 35c33d47… identik). Keputusan: D100-G..D103-G. Entri CHANGELOG: 37-G. Spek UI: `docs/SPEC_UI_GELOMBANG_CUACA.md`. Hasil uji mentah: `docs/research/HASIL_UJI_CUACA_2026-12-02.json`.

## Bagian A — Uji cuaca malam di data user: TIDAK ADA pola yang lolos

Dataset: arsip per jam Open-Meteo ERA5 (lat −7,43, lon 109,24 — Banyumas; zona Asia/Jakarta; lisensi CC BY 4.0). Jendela malam 20:00 tanggal D−1 s.d. 06:00 tanggal D (konstanta bernama di `cuaca_konteks.py`). Konvensi tanggal tidur terverifikasi dari data: baris daily tanggal D memuat tidur yang berakhir pagi D. Dataset konteks tersimpan dapat direproduksi di `cuaca_konteks.json` (127.437 byte; 1.464 titik per jam + provenance lengkap + seri mentah).

Cakupan: 63 malam → 58 malam lengkap berpasangan; 4 malam dikeluarkan karena jendela tidak lengkap (12 Nov 4 jam, 13 Nov 6 jam, 27 Nov 4 jam, 29 Nov 6 jam) dan 28 Nov tanpa agregat — sebabnya 3 hari (12, 27, 28 Nov 2026) rusak di sisi server Open-Meteo (error berulang pada banyak percobaan dan koordinat tetangga). Mode `cuaca_konteks.py --lengkapi` dapat mengisinya kelak; hari gagal selalu tercatat, tidak pernah diisi tebakan.

Hasil keenam uji (Spearman; ambang proyek: n≥20, |rho|≥0,30, kelompok per sisi n≥8, selisih nilai tengah bermakna + uji peringkat Mann-Whitney searah; perancu diperiksa: tanpa 9 malam tenis Selasa, dan khusus November):

| Uji | n | rho | Selisih median (dingin→panas) | MWU p | Tanpa tenis | November saja | Putusan |
|---|---|---|---|---|---|---|---|
| Suhu min vs durasi tidur | 56 | 0,04 | 4,41 → 4,58 jam (+0,17) | 0,937 | rho 0,10 | rho −0,26 | DITAHAN |
| Suhu min vs HRV malam sama | 56 | 0,05 | 81,5 → 84,5 ms (+3,0) | 0,887 | rho 0,18 | rho 0,02 | DITAHAN |
| Suhu min vs skor tidur | 56 | 0,03 | 45 → 50 (+5,0) | 1,000 | rho 0,09 | rho −0,36 (subset saja, berlawanan arah uji utama) | DITAHAN |
| Kelembapan vs durasi tidur | 56 | −0,01 | −0,07 jam | 0,558 | rho 0,04 | rho −0,22 | DITAHAN |
| Kelembapan vs HRV | 56 | 0,10 | +3,0 ms | 0,874 | rho 0,24 | rho −0,12 | DITAHAN |
| Suhu min vs detak istirahat pagi berikut | 57 | −0,22 | 52 → 51 bpm (−1,0) | 0,112 | rho −0,21 | rho −0,03 | DITAHAN |

Semua rho utama |rho| ≤ 0,22 — jauh di bawah ambang 0,30. Satu-satunya yang lolos di subset (skor tidur November, −0,36) berlawanan arah dengan uji utamanya (+0,03): ketidakstabilan subset, bukan pola. **Putusan: cuaca TIDAK terbit sebagai pola personal.** Blok `konteksCuaca` berstatus "konteks-literatur" (teks literatur berlabel + ringkasan angka uji yang ditahan + atribusi Open-Meteo wajib). Bonus konteks: suhu+kelembapan jam mulai tersimpan untuk 31 dari 32 aktivitas (1 aktivitas jatuh pada hari yang rusak di server) — konteks saja, tanpa klaim.

Batas daya uji yang jujur: rentang suhu minimum malam di Banyumas sangat sempit (22,1–24,6 °C pada 58 malam lengkap); suhu luar adalah proksi grid ERA5 (±9–25 km), bukan suhu kamar (AC/kipas tidak terukur).

## Bagian B — Kartu "Hari ini sebaiknya bagaimana" LIVE

Mesin pipeline baru `kartu_harian.py` menerbitkan blok snapshot aditif `kartuHarian` (schemaVersion tetap 7; validasi aditif-opsional di schema_contract: label sumber persis dua nilai sah, maks 3 baris pagi, sore 1 item, kata vonis terlarang ditolak, atribusi wajib). Pemicu dua lapis persis rancangan riset Bagian 2 (ambang mutlak hanya lapis atas; sisanya relatif kebiasaan user). Aturan frekuensi (baris sama maks 2 hari berurutan) terimplementasi deterministik lewat hitungan hariBerurutan dari blok terbit sebelumnya. Ranah terlarang riset §2.4 ditegakkan (tanpa vonis, tanpa angka studi sebagai risiko personal; maks satu angka studi per baris sebagai konteks populasi).

Keluaran hari ini (2026-12-02) persis seperti tampil di Space:
- Pagi 1 — [berlaku umum dari literatur] "Semalam kamu tidur 1,15 jam. Dalam studi kecelakaan populasi besar, tidur di bawah 4 jam berhubungan dengan risiko menjadi penyebab kecelakaan belasan kali lebih tinggi. Bila harus berkendara jauh hari ini, pertimbangkan berangkat setelah tidur siang singkat, bergantian menyetir, atau menunda perjalanan yang tidak mendesak."
- Pagi 2 — [berlaku umum dari literatur] beban pikir: perhatian & ketelitian paling terpengaruh, bukan kemampuan berpikir; fokus di awal hari; keputusan besar tak mendesak ditunda; kopi membantu rasa kantuk tetapi kualitas keputusan tetap menurun (pemicu: tidur 1,15 jam + 5 sinyal F01 memburuk).
- Pagi 3 — [dari datamu] "Setelah malam 1,15 jam dan sesi berat kemarin (Tennis, 245,8 menit), hari ini lebih cocok untuk gerak ringan — jalan santai atau peregangan." (beban kemarin 166,4 vs nilai tengah semua aktivitas 37,8).
- Kandidat E (sosial) sebenarnya terpicu tetapi terpotong batas maks 3 baris — tercatat di blok.
- Sore — [berlaku umum dari literatur] target tidur 22:32 (nilai tengah jam bangun 14 malam 06:32 − kebutuhan 8 jam; tidak dimajukan karena hutang model 70,61 jam tidak di atas nilai tengah rentang hutangnya 76,28 jam — angka audit tertulis di angkaKunci); kopi terakhir 16:32 (target − 6 jam, aturan Drake).

Space: kartu di Dashboard tepat di bawah strip Wawasan Hari Ini, dirender murni dari blok (judul, label, angka dari blok; Space tidak menghitung ulang); item sore sub-bagian "Sore ini"; expander "Mengapa saya melihat ini?" (alasan per baris + konteks cuaca berlabel literatur + atribusi persis blok + catatan blok); keadaan kosong jujur dari pagiKosong/alasanPagiKosong. Glosarium +2 istilah ("Suhu luar", "Jam kopi terakhir") → 30 istilah. Muat ulang snapshot by-reference (657.359 byte, SHA 868a8cd4… diverifikasi dari berkas itu sendiri) lewat seed yang diregenerasi; data buatan user tidak disentuh; status sinkron satu sumber tidak berubah (#53 manual, LULUS DENGAN PERINGATAN).

Catatan mekanisme snapshot: build mandiri tidak menulis blok keyInfo/syncGate/syncLog (ketiganya ditulis sync.py saat sinkron resmi). Ketiga blok catatan sinkron #53 dipulihkan ke snapshot hasil build dari snapshot #53 (asOf identik) supaya status satu sumber Space tetap membaca catatan gerbang yang benar; sinkron resmi berikutnya menulisnya kembali secara alami. pipelineTests tertanam tidak terpengaruh (125 hasil dari build ini).

## Tes

- Pipeline: 125 tes (baru T89–T92, kelas peringatan, semua PASS). Run tertanam di snapshot: 124 PASS / 1 FAIL — satu-satunya FAIL = T62 (peringatan kesegaran data hari berjalan; keadaan awal gelombang, TIDAK diubah). Run mandiri ulangan sempat memunculkan FAIL tambahan K01 (canary keamanan yang meminta token Garmin live; HTTP 504 dari server Garmin saat run itu; K01 PASS pada run tertanam — gangguan layanan luar, bukan regresi). Kontrak skema 0 pelanggaran; check-manifest OK (30 berkas kode).
- Space: 82 tes = 81 PASS / 1 WARN (S04 garis dasar) / 0 FAIL. Baru AG51–AG54 semua PASS (render & batas 3 baris; label sumber selalu sah; keadaan kosong jujur; cuaca hanya konteks literatur berlabel + atribusi). AG46 tetap PASS (status sinkron tidak berubah makna). Tidak ada tes lama diubah/dilemahkan.

## Integritas

- ambientStrain identik byte-per-byte (hash kanonis adbbcf43… sebelum = sesudah). Tabel daily (63 baris) & activities (32 baris) bersidik sama dengan awal gelombang. chat_context.json tidak berubah (SHA 0c991c36…). Config identik byte-per-byte (v8; kalibrasi beku utuh). Snapshot akhir 657.359 byte (sesudah pemulihan blok sinkron), schemaVersion 7.
- Produksi: hash history.db & snapshot.json identik awal vs akhir gelombang (disebutkan di laporan koordinator).
