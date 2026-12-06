# SPEC UI — Gelombang 4 (untuk integrasi Space `gayuh-biolab-graph` oleh agen utama)

Semua perubahan di bawah ini adalah sisi Space. Pipeline sudah menerbitkan datanya (snapshot salinan per 2026-12-01T21:29:40+07:00; suite 109 PASS / 0 WARN / 0 FAIL). Aturan tetap: angka hanya dari snapshot, bahasa awam, kartu ramping (judul + satu baris + angka kunci; rincian di expander).

## 1) Hutang tidur: tampilkan rentang, bukan angka tunggal

- **Kartu Tidur (F02+F03):** angka utama hutang tidur kini memakai `fiturGelombang1.f03HutangTidurPeluruhan.hutangTeks` (sudah berupa kalimat awam siap tampil: "Hutang tidurmu diperkirakan sekitar 36–109 jam. …"). Angka kunci menonjol = `rentangHutangJam.bawahJam`–`atasJam` (format Indonesia: 36–109). Nilai model tetap tersedia sebagai `hutangJam` (67,0) — tampilkan hanya di expander sebagai "nilai model yang dipakai aplikasi".
- **Kartu wawasan skenario (Wawasan Hari Ini, item `skenario-hutang-7hari`):** skenario TETAP memakai nilai model (`angkaKunci.saldoSekarangJam` 67,0 -> `skenarioKebutuhanJam` 47,38 / `skenarioPolaTerakhirJam` 67,99). Tambahkan konteks rentang dari `angkaKunci.rentangHutangJam` pada baris/expander ("sebagai gambaran, perkiraan hutang saat ini berkisar 36–109 jam"). Label "Skenario hitungan, bukan ramalan" tidak berubah.

## 2) Chip tingkat tengah "sedang dipantau"

- `wawasanAtAGlance.item[].tingkat` kini punya nilai sah keempat: **`sedang dipantau`** (di antara "baik" dan "perhatian"). Beri chip/warna tengah (mis. kuning lembut) berbeda dari "perhatian". Item deviasi bisa datang dengan tingkat ini; ringkasannya sudah menyebut hitungan sebenarnya ("Ada 1 dari 6 sinyal yang menyimpang…") — render penuh, jangan dipotong.
- Item deviasi juga bisa bertingkat "perhatian" dengan judul "Data kebiasaanmu masih dikumpulkan" (keadaan riwayat belum cukup) — jangan petakan ke warna hijau.

## 3) Label "belum cukup data" pada beban (Physical Strain)

- `physicalStrainNeuralRecovery.acwr` kini bisa **null**; saat null, tampilkan `acwrLabel` = "belum cukup data" sebagai teks (bukan angka), dan `acwrFallback: true` tersedia sebagai penanda. Jangan tampilkan 1,0 atau zona "seimbang" untuk hari seperti itu.
- Penanda cakupan baru di blok yang sama: `cakupanLabel` {dari, sampai, nHariValid} (nyata: 2026-11-17 s/d 2026-12-01, 15 hari) — tampilkan sebagai keterangan kecil "Label beban dihitung dari data 17 Nov–1 Des (15 hari)"; `info.hariParsialKronis` (6) boleh masuk expander.

## 4) Pengawatan jembatan Lapisan 3 sisi Space (chat)

Kontrak pipeline kini ada di `aiGuardrails.jembatanLapisan3`:
- `pemicuWajib`: "tahun ini", "sepanjang waktu", "rekor", "terbaik", "terburuk", "bandingkan", "kapan terakhir", "bulan lalu", tanggal di luar jendela 14 hari. Perute chat WAJIB mengenali pemicu ini dan menjalankan jembatan (pola router Layer 3 yang sudah ada diperluas ke pemicu ini).
- `perintahTersedia`: `--tren METRIK DARI SAMPAI`, `--banding METRIK TANGGAL`, `--distribusi DARI SAMPAI` kini perintah resmi read-only `query_history.py` (di samping `--tanggal/--bulan/--range/--terbaik/--terburuk` yang sudah ada). Pemetaan maksud dasar: "bandingkan" -> `--banding`, "tren/bagaimana perkembangan" -> `--tren`, "kapan terakhir" -> pencarian tanggal terakhir kondisi terpenuhi dari keluaran harian/`--range`, "bulan lalu" -> `--month` bulan sebelumnya.
- **Perubahan bentuk CLI yang harus diikuti:** `--month` kini mengembalikan field median (`stepsMedian`, `avgHrvMs` = median HRV, `daysWithData`, `nValidMetrik`); `--range` mengembalikan `median` + `daysWithData` (field `avg` TIDAK ada lagi). Sesuaikan parser hasil jembatan.
- Blok rekor untuk konteks chat: `layers.allTimeRecords` (labelnya kini berbahasa awam, mis. "Detak jantung istirahat terendah") — sertakan sebagai blok konteks rekor agar pertanyaan rekor bisa dijawab dari konteks bila jembatan tidak dipicu.
- **Penanda sumber jawaban:** jawaban yang memakai jembatan/blok rekor diberi penanda sumber (mis. label kecil "dari riwayat lengkap") sesuai aturan klaim di `jembatanLapisan3.aturanKlaim`; tanpa hasil jembatan, untuk klaim tahun ini/sepanjang waktu/rekor AI wajib menyatakan belum bisa memeriksa riwayat lengkap.
- Ambang relasi: klaim hubungan antarhari hanya boleh dinyatakan kuat bila pasangan hari >= `jembatanLapisan3.minPasanganRelasiAntarHari` (20).

## 5) Blok bulanan berganti definisi — periksa konsumen

- `layers.monthlyAggregates` SEKARANG adalah blok median kanonis (identik dengan blok utama `monthlyAggregates`, kini termasuk `stepsMedian/stepsRange/nValidMetrik`). Konsumen Space yang dulu membaca field rata-rata (`avgSteps`, `avgHrvMs`, `avgSleepHours`, `avgStress`) dari `layers.monthlyAggregates` akan membaca nilai median dengan nama field lama untuk HRV/tidur/stres (definisi berubah sesuai keputusan user) — dan `avgSteps` TIDAK ada lagi di blok itu (langkah memakai `stepsMedian`). Arahkan konsumen langkah ke `stepsMedian`; bila ada tampilan yang memang harus rata-rata, sumbernya kini `layers.monthlyAveragesLegacy` (nama eksplisit).
- Kartu tren bulanan: gunakan median + `nValidMetrik` untuk keterangan "dari N hari tercatat".

## 6) Teks awam baru yang kini datang dari pipeline (jangan ditimpa teks lama di Space)

- Penanda kelengkapan per hari (`days[].completeness.penanda[].teks`): kini berbunyi "perkiraan stres/detak jantung bergeser … menit dari biasanya" dan "jam pakai … menyimpang … dari nilai tengah hari kerja/akhir pekan …" — tampilkan apa adanya.
- Komponen cakupan hari bisa **null** (`jam_tidur`, `jam_bangun`, `cakupan_bangun` pada `days[].completeness.rincian`) untuk malam tanpa catatan tidur — renderer hari harus menampilkan "tidak ada data", bukan 0.
- `sportsSummary7d.aiInsight` kini memuat padanan awam label status ("Primed (siap beraktivitas penuh)" dsb.) dari sumbernya.
- `atAGlance.hrvStatus` kini punya `rentangLabel` ("Rentang dari Garmin") & `weeklyAvgLabel`; `baselines.sumberRentang` = "Rentang personal dari kebiasaanmu" — pakai untuk membedakan dua rentang HRV yang tampil berdampingan.
- `fiturGelombang1.f02KeteraturanTidur` kini punya `malamTercatatDari`/`malamTercatatSampai` + catatan awam ("…tercatat untuk 14 malam (dari 2026-11-18 sampai 2026-12-01)…") — pakai sebagai label jendela kartu Tidur.
- Label rekor di `layers.allTimeRecords` kini "Detak jantung istirahat terendah/tertinggi".

## 7) Yang TIDAK berubah

- Blok `ambientStrain` (Beban di luar olahraga): isi identik dengan sebelum Gelombang 4 — spek Gelombang 3 tetap berlaku apa adanya.
- Nama/tingkat lain, struktur snapshot (schemaVersion 7), dan seluruh angka di luar butir 1–6 tidak berubah.
