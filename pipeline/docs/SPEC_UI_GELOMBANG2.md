# SPEC UI — Gelombang 2 (untuk builder Space Gayuh BioLab Graph)

Dikoordinasikan **Frontend QA** (koordinator UI ronde ini,
rekomendasi MSG-GBG-20261202-070/071/072) dengan masukan semua
agen lewat docs/REKOMENDASI_AGEN_GELOMBANG2.md. Sumber data:
SATU blok baru di snapshot, `wawasanAtAGlance` (dihitung
pipeline `insight_engine.py`, D63-G..D66-G). Contoh di bawah
adalah nilai NYATA snapshot salinan per 2026-12-01.

Mandat user yang melandasi spek ini (2 Des 2026 01:32 WIB): UI
boleh diubah, direduksi, dan dipercantik demi sistem aplikasi
yang lebih baik. Mandat itu TIDAK melonggarkan satu pun aturan
di Bagian 4 (yang tidak boleh berubah).

## Fakta UI saat ini (terverifikasi Frontend QA dari kode Space)

- Grid At a Glance tepat 7 kartu (`GLANCE_CARD_KEYS`, aturan
  AG02): "Detak Jantung", "Menit Intensitas", "Kalori Terbakar",
  "Stres", "Body Battery", "Skor Tidur", "Status HRV". Tidak
  ada kartu Langkah di grid ini (langkah ada di kartu harian)
  dan Training Readiness sudah tidak ada sejak Step 0.6b.
- Di area glance yang sama ikut tampil: "Physical Strain and
  Neural Recovery" (blok AI Prescription), "Ambient Strain"
  (AI Insight), "Aktivitas Olahraga — 7 Hari Terakhir"
  (terlipat, AI Insight).
- Di bawah At a Glance: kartu F01 "Deviasi dari kebiasaan
  Anda"; kartu harian dengan 6 StatTile ("Detak Jantung
  Istirahat", "Tidur Semalam", "HRV", "Stres", "Body Battery",
  "Tidur — Fase") + batang fase tidur; bagian "Insight & Tren
  14 Hari" dengan 6 StatTile rata-rata; grafik tren; kartu
  "Mingguan — 4 Sinyal Malam" (F05) dan "Tidur — Keteraturan &
  Hutang" (F02+F03); lalu Tren Bulanan, Rekor, Rincian Harian,
  Aktivitas Terakhir, kolom Tanya AI.
- Angka `sleepDebtHours` lama (2,5 jam) tampil sebagai segmen
  teks "Sleep Debt …h" pada baris metadata kartu Physical
  Strain (fungsi `strainCardView`), bergabung dengan kuadran +
  ACWR — tanpa penjelasan beda definisi dari hutang F03
  66,85 jam.

## Bentuk JSON blok (nyata, dipadatkan)

```json
{
  "wawasanAtAGlance": {
    "versi": 1,
    "sumber": "blok snapshot terhitung: fiturGelombang1, baselines, atAGlance",
    "tanggal": "2026-12-01",
    "maksTampil": 5, "jumlahItem": 6, "jumlahTampil": 5,
    "item": [
      {"id": "tidur-kurang", "kategori": "tidur",
       "judul": "Tidurmu jauh di bawah kebutuhan minggu ini",
       "ringkasan": "Rata-rata tidur 7 hari terakhir 4,6 jam dari kebutuhan 8 jam — kurang sekitar 3,4 jam per malam (dari 7 malam tercatat).",
       "tingkat": "prioritas",
       "dasar": "fiturGelombang1.f05PanelMingguan.tidurJam + fiturGelombang1.f03HutangTidurPeluruhan.kebutuhanTidurJam",
       "angkaKunci": {"rataTidur7HariJam": 4.6, "kebutuhanJam": 8.0, "kurangPerMalamJam": 3.4, "n": 7},
       "saran": "Coba majukan jam tidur 30–60 menit lebih awal minggu ini dan jaga jam bangun tetap; perubahan kecil yang konsisten lebih mudah dijaga daripada mengejar satu malam panjang.",
       "tampil": true},
      {"id": "skenario-hutang-7hari", "kategori": "skenario",
       "judul": "Saldo hutang tidurmu 7 hari ke depan dalam dua skenario",
       "ringkasan": "Saldo model peluruhan saat ini 66,85 jam. Bila tidur 8 jam tiap malam, saldo model menjadi 47,27 jam dalam 7 hari; bila pola rata-rata 4,6 jam per malam berlanjut, saldo model menjadi 67,89 jam. Skenario hitungan, bukan ramalan — angka ini aritmetika model F03, bukan gambaran pasti kondisi tubuhmu.",
       "tingkat": "prioritas",
       "dasar": "fiturGelombang1.f03HutangTidurPeluruhan + fiturGelombang1.f05PanelMingguan.tidurJam",
       "angkaKunci": {"saldoSekarangJam": 66.85, "skenarioKebutuhanJam": 47.27, "skenarioPolaTerakhirJam": 67.89, "asumsiKebutuhanJam": 8.0, "asumsiPolaJam": 4.6, "horizonHari": 7, "paruhWaktuHari": 14.0},
       "saran": "Skenario pertama menunjukkan arah perbaikan yang realistis: tidur sesuai kebutuhan secara konsisten menurunkan saldo model perlahan, tanpa perlu melunasi sekaligus.",
       "tampil": true, "label": "Skenario hitungan, bukan ramalan"},
      {"id": "pemulihan-hrv", "kategori": "pemulihan",
       "judul": "Pemulihan semalam baik, tapi energi dan tidurmu tertinggal",
       "ringkasan": "HRV semalam 95 ms, di atas rentang normal personalmu 76–93 ms (z 1,29). Namun Body Battery terakhir 5 dan tidur semalam 4,45 jam — baca sinyal ini bersama gambaran keseluruhan, bukan sebagai lampu hijau penuh.",
       "tingkat": "perhatian", "dasar": "baselines.metrik.hrv",
       "angkaKunci": {"hrvMs": 95.0, "zScore": 1.29, "rentangNormal": [76.35, 92.65], "n": 22, "bodyBatteryTerakhir": 5, "tidurSemalamJam": 4.45},
       "saran": "Utamakan pemulihan hari ini: aktivitas ringan dan tidur lebih awal malam ini.", "tampil": true},
      {"id": "stres-mingguan", "kategori": "stres",
       "judul": "Beban fisiologis mingguanmu sedang naik",
       "ringkasan": "Rata-rata indeks stres Garmin 7 hari terakhir 26 dibanding 22,29 pada 7 hari sebelumnya (naik 3,71). Ini indeks fisiologis Garmin, bukan ukuran stres psikologis yang dirasakan.",
       "tingkat": "perhatian", "dasar": "fiturGelombang1.f05PanelMingguan.stres",
       "angkaKunci": {"rataRata7Hari": 26.0, "rataRata7HariSebelumnya": 22.29, "selisih": 3.71, "n": 7},
       "saran": "Sisipkan jeda singkat dan aktivitas ringan di blok waktu yang biasanya padat, dan perhatikan jam tidurmu minggu ini.", "tampil": true},
      {"id": "keteraturan-tidur", "kategori": "keteraturan",
       "judul": "Jadwal tidurmu mulai lebih teratur",
       "ringkasan": "Sebaran titik tengah tidur menyempit 23,4 menit dibanding 7 malam sebelumnya (SD 36,5 menit, dari 14 malam tercatat).",
       "tingkat": "baik", "dasar": "fiturGelombang1.f02KeteraturanTidur",
       "angkaKunci": {"sdTitikTengahMenit": 36.5, "trenSdMenit": -23.4, "nValid": 14},
       "saran": "Pertahankan jam tidur-bangun yang konsisten; keteraturan adalah kebiasaan perilaku yang bisa dijaga.", "tampil": true},
      {"id": "deviasi-kebiasaan", "kategori": "deviasi",
       "judul": "Tubuhmu berada dalam kebiasaan normalmu",
       "ringkasan": "Tidak ada sinyal yang menyimpang searah-buruk hari ini (0 dari 6 sinyal dibanding median 28 hari personalmu); penanda \"Deviasi dari kebiasaan Anda\" tidak aktif.",
       "tingkat": "baik", "dasar": "fiturGelombang1.f01DeviasiMultiSinyal",
       "angkaKunci": {"aktif": false, "jumlahSinyalBuruk": 0, "hariBerurutan": 0, "jumlahSinyal": 6},
       "saran": "Tidak ada tindakan khusus; pertahankan pola tidur dan aktivitas seperti biasa.", "tampil": false}
    ],
    "catatan": "Wawasan adalah parafrase berbahasa makna dari angka yang sudah terhitung di blok sumbernya; tingkat diturunkan dari ambang tertulis di insight_engine.py. Saran bersifat gaya hidup umum, bukan diagnosis atau saran medis."
  }
}
```

Catatan bentuk untuk builder:

- UI merender HANYA item dengan `tampil: true`, dalam urutan
  persis daftar `item`. UI tidak mengurutkan ulang, tidak
  mempromosikan item `tampil: false`, tidak membuat kartu ke-6.
- `tingkat` hanya tiga nilai: `baik` | `perhatian` |
  `prioritas`. Teks chip tingkat: "Baik" | "Perlu perhatian" |
  "Prioritas".
- Field `label` hanya ada pada item kategori `skenario` dan
  wajib tampil verbatim sebagai chip di kepala kartunya.
- Nilai di dalam `angkaKunci` boleh null pada kondisi data
  kurang (itemnya sendiri tidak diterbitkan bila data intinya
  kurang; null hanya mungkin pada sub-field pendamping seperti
  `trenSdMenit`) — tampilkan sebagai "belum cukup data", jangan
  sebagai 0.

## 1. At a Glance menjadi bahasa wawasan

### 1.1 Judul dan urutan bagian

- Judul bagian (h2) "At a Glance" diganti menjadi **"Wawasan
  Hari Ini"**, subjudul satu baris: "Ringkasan makna dari data
  terakhir Anda — angka rinci ada di bawahnya." Pertahankan
  `aria-label` "At a Glance" pada bagian agar rujukan struktur
  yang ada tidak pecah (verifikasi builder terhadap tes
  AG02/AG25 yang ada).
- Urutan dashboard baru: (1) strip wawasan, (2) kartu F01
  "Deviasi dari kebiasaan Anda" (posisi tetap), (3) expander
  "Angka Rinci Hari Ini", (4) kartu harian yang sudah
  direduksi, (5) "Insight & Tren 14 Hari" yang sudah direduksi,
  (6) grafik tren, (7) "Mingguan — 4 Sinyal Malam" (F05) dan
  "Tidur — Keteraturan & Hutang" (F02+F03), (8) Tren Bulanan,
  Rekor, Rincian Harian, Aktivitas Terakhir, kolom Tanya AI.

### 1.2 Strip wawasan

- Elemen PERTAMA di dalam bagian, lebar penuh, di atas semua
  kartu metrik. Isi: item `tampil: true` dari blok (maks 5).
  Tata letak: tumpukan vertikal di mobile; layar lebar grid
  2 kolom dengan kartu pertama membentang 2 kolom sebagai
  wawasan utama.
- Anatomi kartu: (a) chip teks tingkat, (b) judul dari pipeline
  sebagai teks terbesar kartu, (c) ringkasan dari pipeline
  (maks 2 baris tampil), (d) saran dari pipeline dengan label
  kecil "Saran", (e) untuk kategori skenario: chip label
  verbatim (lihat 1.4).
- Blok null/kosong: strip tidak dirender sama sekali dan grid
  metrik tampil terbuka sebagai tampilan utama (pola sembunyi
  anggun yang sama dengan kartu Physical Strain/Ambient Strain
  saat bloknya tidak ada). UI tidak mengarang kartu pengganti.

### 1.3 Satu bahasa warna tingkat

| Tingkat | Warna aksen (variabel tema yang ada) | Perlakuan |
|---|---|---|
| baik | `var(--lime)` | Chip teks lime di atas permukaan netral |
| perhatian | `var(--amber)` | Chip teks amber + garis aksen kiri kartu 3px amber |
| prioritas | `var(--rose)` | Chip teks rose + garis aksen kiri 3px rose + judul ditebalkan |

Warna tidak pernah menjadi satu-satunya pembawa makna — teks
tingkat selalu tampil sebagai kata pada chip (pola
`SemanticPill` yang sudah ada). Warna identitas per metrik pada
kartu lama tidak dipakai lagi sebagai bahasa tingkat.

### 1.4 Kartu skenario

- Kartu kategori `skenario` dibedakan visual: bingkai garis
  putus-putus (`border dashed`, `var(--border)`), chip label
  verbatim dari field `label` ("Skenario hitungan, bukan
  ramalan") di kepala kartu.
- **Penyesuaian Orchestrator atas usul Frontend QA:** kartu
  skenario mengikuti URUTAN pipeline (saat ini posisi ke-2),
  BUKAN dipindah paksa ke posisi terakhir — urutan adalah
  keputusan pipeline (rekomendasi 070 sendiri mewajibkan
  "urutan persis dari pipeline"); pembeda visual di atas yang
  memisahkannya dari kartu faktual, bukan posisi.

### 1.5 Angka mentah turun menjadi detail pendukung

- Seluruh grid glance saat ini (7 GlanceCard + Physical
  Strain + Ambient Strain) dipindah utuh ke dalam satu
  expander **"Angka Rinci Hari Ini"**, terlipat secara default
  di semua ukuran layar, meniru pola `SportsSummary7dCard`
  (kepala dapat diklik, `aria-expanded`, ChevronDown berputar).
- Isi expander TIDAK berubah sama sekali: urutan kartu, label
  F04 verbatim pada kartu Body Battery dan Stres, SemanticPill,
  BaselineRangeBar, blok AI Prescription/AI Insight, dan kunci
  AG02 tepat 7 kartu glance. Yang berubah hanya wadah dan
  visibilitas awalnya.
- "Aktivitas Olahraga — 7 Hari Terakhir" TIDAK ikut ke
  expander ini — ia dipindah (lihat R9).
- Pengikatan event expander: delegasi terpusat `data-action`,
  `onclick` inline tetap nol, setiap nilai `data-action` wajib
  punya handler (verifikasi builder pada implementasi akhir).

## 2. Daftar reduksi konkret

- **R1 — Hapus duplikasi tidur di kartu harian.** Hapus
  StatTile "Tidur Semalam", StatTile "Tidur — Fase", dan
  batang "Rincian fase tidur semalam" dari kartu harian.
  Alasan: durasi, skor, dan fase yang sama sudah lengkap di
  kartu "Skor Tidur" pada grid glance.
- **R2 — Pertahankan kartu F02+F03 dengan label jendela.**
  Isi kartu "Tidur — Keteraturan & Hutang" utuh; tambahkan
  subjudul jendela: "Konteks 28 hari dan saldo peluruhan —
  bukan tidur semalam". Alasan: setelah R1 hanya ada dua
  pembawa topik tidur yang berbeda makna secara sah, dan label
  jendela membuat bedanya terbaca.
- **R3 — Hapus angka hutang tidur lama dari metadata strain.**
  Hapus segmen teks "Sleep Debt …h" (`sleepDebtHours`) dari
  baris metadata kartu "Physical Strain and Neural Recovery"
  (`strainCardView`); baris menyisakan kuadran + ACWR.
  Satu-satunya angka hutang tidur di dashboard setelah ini:
  `hutangJam` F03 pada kartu F02+F03 (selalu bersama
  `defisitSemalamJam` dan `catatan`). Alasan: dua angka bernama
  sama berbeda definisi tanpa penjelasan adalah sumber salah
  baca terbesar saat ini. **Risiko builder:** bila ada tes yang
  mengunci teks metadata strain sebagai kontrak, item ini naik
  menjadi DECISION_NEEDED ke user — tes tidak boleh dilemahkan
  untuk mengakomodasinya.
- **R4 — Training Readiness: pertahankan ketiadaannya.**
  Jangan buat kartu/placeholder/baris "tidak tersedia" dalam
  bentuk apa pun, dan blok wawasan tidak boleh menyiratkan
  skor kesiapan gabungan. Alasan: metrik tidak diekspos Garmin
  Personal API; kartu kosong hanya menambah derau.
- **R5 — Hapus duplikasi empat metrik di kartu harian.** Hapus
  StatTile "Detak Jantung Istirahat", "HRV", "Stres", "Body
  Battery" dari kartu harian (bersama R1, seluruh grid 6
  StatTile kartu harian hilang). Kartu harian menyisakan
  cincin langkah, jarak/kalori/intensitas dalam teks,
  kelengkapan data, dan daftar aktivitas hari itu. Alasan:
  keempat angka sudah menjadi kartu utama grid glance dengan
  konteks baseline lebih kaya.
- **R6 — Lipat Physical Strain & Ambient Strain.** Keduanya
  masuk expander "Angka Rinci Hari Ini" (Bagian 1.5) tanpa
  mengubah isi. Alasan: teks insight/prescription keduanya
  tumpang tindih fungsi dengan strip wawasan; dashboard tidak
  boleh punya tiga sumber "kesimpulan" yang bersaing di layar
  pertama.
- **R7 — Label F04: samakan perlakuan visual, teks utuh.**
  Kedua teks label F04 tetap verbatim pada kartunya
  masing-masing (kewajiban SPEC Gelombang 1), diseragamkan
  menjadi keterangan kecil 11px di kaki kartu. Strip wawasan
  TIDAK mengutip/memparafrasekan label F04. Penggabungan label
  ke kartu terpisah DITOLAK (memutus konteks label dari
  angkanya).
- **R8 — Lipat grid rata-rata 14 hari.** Grid 6 StatTile di
  "Insight & Tren 14 Hari" dilipat ke expander "Rata-rata 14
  hari" di bagian yang sama; daftar teks `insights.texts`
  tetap tampil terbuka sebagai isi utama. Alasan: rata-rata
  yang sama muncul lagi di F05 (7 hari) dan Tren Bulanan;
  yang perlu terbuka adalah narasinya.
- **R9 — Pindah ringkasan olahraga.** Kartu "Aktivitas
  Olahraga — 7 Hari Terakhir" dipindah dari area glance ke
  tepat di atas bagian "Aktivitas Terakhir" sebagai ringkasan
  agregatnya; isi dan perilaku lipatnya tidak berubah. Alasan:
  agregat 7 hari adalah konteks daftar aktivitas, bukan angka
  glance harian.

## 3. Perbaikan estetika & hierarki yang aman

1. Hierarki tipografi tiga tingkat konsisten: judul bagian
   pola h2 yang ada (font-display 20px semibold); judul kartu
   wawasan 16px semibold (menyamai kartu F01/F05); judul kartu
   di dalam expander tetap 13px seperti GlanceCard sekarang.
2. Satu bahasa warna tingkat (Bagian 1.3) dipakai juga untuk
   menyelaraskan elemen status yang sudah ada (mis. chip
   penanda F01), tanpa mengubah warna identitas metrik di
   dalam grafik tren. Tidak ada warna tingkat baru.
3. Kepadatan layar pertama turun tanpa menghapus data: strip
   wawasan (maks 5) + kartu F01 satu baris saat tidak aktif +
   awal kartu harian; semua angka lama tercapai dalam satu
   ketukan expander.
4. Urutan bagian mengikuti alur makna ke bukti dan label
   jendela naik monoton (harian, 7 hari, 28 hari, bulanan),
   selaras prinsip 3 lapis.
5. Ritme permukaan diseragamkan: kartu dan expander baru
   memakai permukaan, radius, ring, padding yang sama dengan
   kartu yang ada (`bg-[var(--surface)]`,
   `ring-1 ring-[var(--border)]`, `p-4 sm:p-5`, `mt-4`,
   gap grid 3); ikon Lucide `strokeWidth` 1,75.
6. Teks pendukung diperketat, bukan ditambah: subjudul dan
   keterangan jendela satu baris kelas teks redup yang ada
   (`text-xs text-[var(--dim)]`); dilarang menambah paragraf
   penjelasan baru untuk menambal kebingungan — kebingungan
   diselesaikan oleh reduksi, bukan teks tambahan.

## 4. Yang TIDAK boleh berubah (dijaga Frontend QA sebagai verifier)

1. Anchor A1–A10 utuh: tes tidak dilemahkan dan Diagnostik
   tampil apa adanya (A3); kredensial tidak pernah muncul di
   UI/konsol/log/konteks AI (A5); prinsip 3 lapis dengan label
   jendela jujur (A6); lantai faktual AI semua mode (A7);
   Bahasa Indonesia, format angka Indonesia, Asia/Jakarta,
   0 emoji, Lucide strokeWidth 1,75 (A8); Nilai Fakta Acuan
   hanya di Diagnostik (A10).
2. Label F04 verbatim dari snapshot pada kartunya; label dan
   catatan F01 verbatim; dilarang menambah kata
   risiko/penyakit/infeksi/diagnosis di teks UI mana pun di
   luar disclaimer resmi snapshot.
3. Branding terkunci tes: nama "Gayuh BioLab" dan identitas
   Space salinan `gayuh-biolab-graph` tidak berubah; produksi
   tidak disentuh.
4. Tanpa hitung ulang di UI: angka, tingkat, urutan, dan saran
   wawasan final dari pipeline. UI tidak menghitung tingkat
   dari angka mentah dan tidak mengagregasi ulang dari
   `days`/`dailyHistoryCompact`.
5. Null = "belum cukup data"/"tidak tersedia", tidak pernah
   0; `n` F05 dan `nValid` F02 selalu tampil; F02 tidak pernah
   disebut "SRI" atau skor 0–100.
6. AG02 dipertahankan: kunci kartu glance tepat 7 bila grid
   dirender; Training Readiness tetap tidak ada.
7. Tanpa cron: salinan tetap sinkron manual; jendela D12
   berlaku untuk build/deploy.
8. Pola event aman: `onclick` inline nol; interaksi baru lewat
   delegasi `data-action` dengan handler terdaftar; setiap
   perubahan lolos pindai ulang 0 emoji + 0 onclick dan uji
   regresi penuh per fungsi.
9. Label skenario tidak dilunakkan: "Skenario hitungan, bukan
   ramalan" tampil persis dan menonjol; dilarang mengubahnya
   menjadi bahasa ramalan, target, atau janji hasil.

## 5. Catatan verifikasi untuk builder

- Bentuk field blok di spek ini adalah bentuk FINAL dari
  pipeline (bukan usul): `id, kategori, judul, ringkasan,
  tingkat, dasar, angkaKunci, saran, tampil`, plus `label`
  khusus kategori skenario.
- Periksa dampak mempertahankan `aria-label` "At a Glance"
  dan penghapusan segmen "Sleep Debt" (R3) terhadap tes Space
  yang ada (AG02/AG25 dan tes strain) SEBELUM menerapkan;
  konflik tes = DECISION_NEEDED, bukan pelemahan tes.
- Space membaca snapshot SALINAN garmin_base_graph terbaru
  (yang kini memuat `wawasanAtAGlance` + 96 tes tertanam).
