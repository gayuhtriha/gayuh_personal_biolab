# Penerapan Pertama UI/UX Pro Max — Penilaian Ulang Usulan UX Terbuka

Dokumen ini adalah bukti pakai pertama skill "UI/UX Pro Max" (terpasang di `~/workspace/custom-skills/ui-ux-pro-max/`, keputusan D104-G) oleh agen Frontend QA UI/UX. Isinya menilai ulang enam usulan UX terbuka dari laporan Mode Pengguna perdana (paket perbaikan sinkron, Entri 36-G) dengan lensa data skill.

Sifat dokumen: REKOMENDASI berprioritas untuk ronde berikutnya / keputusan user. Tidak ada perubahan Space yang dibuat dari dokumen ini. Seluruh pencarian dijalankan lokal dengan:

```bash
python3 "/home/hatch/workspace/custom-skills/ui-ux-pro-max/scripts/search.py" "<kueri>" --domain ux
```

Kaidah yang berlaku selama penilaian: hasil skill adalah penasihat; label terkunci tes, mandat bahasa awam, dan batas wewenang agen (bagian (g) piagam) tetap menang. Kutipan hasil pencarian ditulis apa adanya dari keluaran alat (domain ux, berkas sumber ux-guidelines.csv, kecuali disebut lain).

---

## 1. Konteks awam di samping ringkasan Diagnostik

**Bunyi usulan (Mode Pengguna perdana):** ringkasan gabungan Diagnostik tampil sebagai hitungan mentah (mis. "196 PASS · 1 WARN · 1 FAIL") yang membuat pengguna awam mengira aplikasi rusak, padahal FAIL yang tampil adalah tes kelas peringatan yang memang sengaja ditampilkan jujur. Diusulkan keterangan awam pendamping yang menjelaskan arti angka itu. Usulan ini sejak awal berstatus Perlu Keputusan karena cara menampilkan hasil tes di Diagnostik dikunci aturan kejujuran tampilan (Rules Keras 7: hasil ditampilkan apa adanya, tidak disembunyikan atau diwarnai ulang).

**Apa kata skill:**

- Kueri `"error summary validation"` (domain ux) → kategori *Forms / Accessibility — Focusable Error Summary*: ringkasan masalah harus mudah ditemukan, dan setiap butirnya ditautkan ke sumber masalahnya; ringkasan tidak menggantikan penjelasan di tempat asalnya.
- Kueri `"status summary scanability"` (domain ux) → kategori *Accessibility — Contextual Live Badge Updates*: status disampaikan sebagai pesan kontekstual yang bermakna, "Don't: announce a bare number" — jangan mengumumkan angka telanjang tanpa konteks.
- Kueri `"abbreviation jargon plain language"` (domain ux) → kategori *Feedback — Actionable Error Messages*: pesan harus menyatakan dengan bahasa awam apa yang terjadi dan cara menanggapinya; jangan tampilkan kode mentah atau teks samar.

**Rekomendasi akhir: TETAP, prioritas tetap (sedang–tinggi, jalur Perlu Keputusan).** Lensa skill memperkuat usulan tanpa mengubah jalurnya: angka PASS/WARN/FAIL tetap tampil persis apa adanya (Rules Keras 7 tidak dilanggar), ditambah satu kalimat konteks awam yang menjelaskan arti hitungan itu hari ini, dan setiap butir non-PASS tertaut ke rincian tesnya — persis pola "ringkasan yang dapat ditemukan + butir tertaut ke sumber" dari data skill. Yang berubah hanya penajaman bentuk, bukan keputusan: konteksnya berupa kalimat bermakna, bukan sekadar label tambahan.

## 2. Tanggal mentah di kutipan pola analisis olahraga

**Bunyi usulan:** kutipan pola di "Analisis sesudah olahraga" masih menampilkan tanggal format mesin "2026-11-24", terasa teknis dibanding bagian lain aplikasi yang menulis "24 Nov". Perbaikan tampilan kecil dan aman (murni presentasi, tidak mengubah angka atau makna).

**Apa kata skill:**

- Kueri `"date format display readable"` (domain ux) → kategori *Content — Date Formatting*: "Use relative or locale-aware dates", "Don't: ambiguous date formats" — tanggal ditampilkan mengikuti lokal pengguna, bukan format baku mesin. Hasil yang sama memuat kategori *Content — Number Formatting*: angka besar diformat dengan pemisah sesuai lokal agar terbaca.

**Rekomendasi akhir: TETAP, prioritas NAIK (dari kecil menjadi kerjakan-dulu).** Alasannya: arah usulan persis didukung aturan format tanggal sesuai lokal di data skill, dan proyek ini memang sudah mewajibkan format Indonesia di seluruh tampilan (aturan A8) — jadi ini bukan selera baru, melainkan menutup satu titik yang belum patuh pada aturan yang sudah ada. Biayanya kecil, risikonya nol terhadap angka, dan manfaatnya terasa di setiap kutipan pola. Catatan jujur: tingkat keparahan baris data skill untuk aturan ini tercatat "Low" — kenaikan prioritas datang dari kesesuaiannya dengan aturan proyek A8, bukan dari keparahan versi skill.

## 3. Tombol kembali di halaman detail aktivitas yang panjang

**Bunyi usulan:** tombol kembali hanya ada di atas halaman detail aktivitas; sesudah membaca analisis di bagian bawah, pengguna menggulir jauh untuk pulang. Diusulkan tombol kembali lengket atau tautan "kembali ke atas" di akhir analisis.

**Apa kata skill:**

- Kueri `"back button navigation predictable"` (domain ux) → kategori *Navigation — Back Button* (keparahan High): "Users expect back to work predictably", "Do: preserve navigation history properly", "Don't: break browser/app back button behavior".
- Hasil yang sama → kategori *Navigation — Sticky Navigation*: elemen navigasi tetap (fixed) tidak boleh menutupi isi; beri padding penyeimbang setinggi elemennya pada isi.
- `references/pro-rules.md` → aturan "Scroll and fixed element coexistence": beri inset atas/bawah pada isi agar daftar tidak tersembunyi di balik bilah tetap; daftar periksa pra-serahnya menegaskan isi tergulir tidak boleh tertutup bilah lengket.

**Rekomendasi akhir: TETAP dengan penajaman cara.** Bentuk yang didukung data skill bukan sekadar menggandakan tombol di bawah, melainkan kontrol kembali yang lengket mengikuti pola navigasi lengket: selalu terjangkau selama menggulir, TIDAK menutupi isi (wajib ada inset/padding penyeimbang pada konten), dan perilaku kembalinya tetap dapat ditebak serta tidak merusak riwayat navigasi. Tautan "kembali ke atas" saja lebih lemah menurut lensa ini karena menambah satu langkah sebelum tombol kembali terlihat. Prioritas tetap sedang; murni perbaikan tampilan dalam wewenang agen bila dieksekusi ronde berikutnya.

## 4. Label saklar "7H/14H"

**Bunyi usulan:** singkatan pada saklar Tren "7H/14H" perlu ditebak sebentar oleh pengguna baru (konteks judul membantu); diusulkan label "7 hari/14 hari" bila ruang cukup.

**Apa kata skill:**

- Kueri `"toggle switch label clarity"` (domain ux) → kategori *Forms — Input Labels* (keparahan High): setiap kontrol wajib punya label yang terlihat; jangan mengandalkan isyarat tidak langsung sebagai satu-satunya label. Hasil yang sama → kategori *Content — Compact Label Overflow* (keparahan High): label chip/pil kompak harus tetap utuh satu baris bila memungkinkan, dan nilai lengkapnya harus dapat dijangkau pengguna sentuh — bukan tooltip yang hanya muncul saat diarahkan kursor.
- Kueri `"abbreviation jargon plain language"` (domain ux) → kategori *Feedback — Actionable Error Messages*: teks antarmuka dinyatakan dalam bahasa awam, bukan kode atau singkatan samar.
- Catatan jujur: tidak ada baris data skill yang secara khusus mengatur singkatan satuan waktu; dukungan untuk usulan ini datang dari gabungan kategori label-terlihat + bahasa awam di atas, ditambah mandat bahasa awam proyek sendiri (dan kewajiban glosarium Mode Pengguna). Itu dinyatakan apa adanya, bukan diklaim sebagai aturan skill yang spesifik.

**Rekomendasi akhir: TETAP, prioritas tetap (rendah–sedang).** Ganti label menjadi "7 hari/14 hari" selama lebar HP memungkinkan label tetap satu baris utuh (aturan label kompak); bila di lebar tersempit tidak muat, singkatan boleh bertahan hanya bila teks lengkapnya tetap terjangkau (mis. judul bagian menyebut "Tren 7 hari / 14 hari" secara eksplisit). Perbaikan tampilan kecil dalam wewenang agen.

## 5. Latar dock navigasi lengket yang tembus pandang

**Bunyi usulan:** latar dock navigasi bawah slate-900/90 membuat isi yang tergulir terlihat samar menembus, terasa kurang nyaman; diusulkan mempergelap ke /95 atau latar padat. Kelas dock terkunci tes AG25, jadi perubahan ini memerlukan perubahan kontrak tercatat (Perlu Keputusan).

**Apa kata skill:**

- Kueri `"translucent navigation bar contrast"` (domain ux) → kategori *Accessibility — Color Contrast* (keparahan High): "Minimum 4.5:1 ratio for normal text" terhadap latarnya; dan kategori *Typography — Contrast Readability* (keparahan High): jangan teks abu di atas latar abu — keterbacaan teks di atas permukaan adalah ukurannya.
- `references/pro-rules.md` → aturan "Surface readability (light)": permukaan/kartu harus terpisah jelas dari latar dengan opasitas/elevasi yang cukup; yang dihindari persis "overly transparent surfaces that blur hierarchy" — permukaan terlalu transparan yang mengaburkan hierarki.
- `references/quick-reference.md` → aturan `blur-purpose`: blur dipakai untuk menandai penolakan latar (modal/lembaran), bukan sebagai dekorasi.

**Rekomendasi akhir: TETAP dengan penajaman cara ukur.** Usulan diperkuat lensa skill, tetapi angka opasitas (/90 → /95) bukan ukuran yang sebenarnya: yang wajib dibuktikan saat eksekusi adalah kontras teks dock terhadap latar efektifnya tetap ≥4,5:1 dalam keadaan tergulir paling ramai, dan permukaan dock terbaca sebagai permukaan yang jelas terpisah (bukan sekadar efek blur dekoratif). Jalur tetap Perlu Keputusan karena kelasnya terkunci AG25; prioritas tetap sedang. Bila kelak /95 terbukti belum memenuhi kontras pada guliran ramai, latar padat adalah bentuk yang paling sesuai aturan keterbacaan permukaan.

## 6. Chip sekunder masih 36px

**Bunyi usulan:** chip sekunder (contoh pertanyaan chat, chip jenis catatan Jurnal) tingginya masih 36px — nyaman tetapi di bawah sasaran sentuh ideal 44px; diusulkan menaikkan min-height global tema 36 → 40–44px sebagai paket tersendiri.

**Apa kata skill:**

- Kueri `"touch target mobile minimum size"` dan `"chip badge touch target small"` (domain ux) → kategori *Touch — Touch Target Size* (keparahan High): panduan bergantung platform — iOS 44pt, Android 48dp; untuk web berlaku aturan WCAG Target Size tersendiri. Kategori *Accessibility — Target Size (Minimum)*: lantai WCAG 2.2 AA untuk web adalah 24×24 CSS px atau pengecualian jarak yang setara. Kategori *Touch — Touch Spacing*: jarak antar sasaran yang bersebelahan minimal 8px.
- Konsekuensi jujurnya: chip 36px TIDAK melanggar lantai WCAG web (24px) — jadi ini bukan perbaikan kepatuhan, melainkan kenaikan kenyamanan dan konsistensi menuju patokan proyek 44px yang sudah dipakai dock navigasi (67×44px) dan saklar Tren (sudah dinaikkan ke min-44px pada ronde Mode Pengguna perdana).

**Rekomendasi akhir: TETAP, prioritas tetap (sedang), sebagai paket tersendiri.** Naikkan chip interaktif ke min-height 44px dengan jarak antar chip ≥8px, dikerjakan sekali sebagai paket tema (bukan tambal per chip) agar konsisten dengan lensa sentuh proyek. Penyebutan statusnya di laporan harus jujur: peningkatan kenyamanan di atas lantai aksesibilitas, bukan menutup pelanggaran.

---

## Ringkasan daftar usulan berprioritas (untuk ronde berikutnya / keputusan user)

| Urutan | Usulan | Rekomendasi | Jalur |
|---|---|---|---|
| 1 | Tanggal mentah di kutipan pola → format Indonesia | TETAP, prioritas naik | Eksekusi langsung agen (tampilan murni) |
| 2 | Tombol kembali lengket di detail aktivitas panjang | TETAP, bentuk ditajami (lengket + inset isi) | Eksekusi langsung agen (tampilan murni) |
| 3 | Label saklar "7 hari/14 hari" | TETAP | Eksekusi langsung agen (tampilan murni) |
| 4 | Chip sekunder 36px → 44px (paket tema, jarak ≥8px) | TETAP | Eksekusi langsung agen (tampilan murni, paket tersendiri) |
| 5 | Konteks awam ringkasan Diagnostik | TETAP, bentuk ditajami (kalimat konteks + butir tertaut) | Perlu Keputusan (tampilan hasil tes terkunci aturan kejujuran) |
| 6 | Latar dock /90 → lebih pekat/padat | TETAP, ukuran keberhasilan = kontras ≥4,5:1 terbukti | Perlu Keputusan (kelas terkunci AG25) |

Tidak ada usulan yang gugur. Dua usulan berubah bentuk cara (nomor 3 dan 5), satu naik prioritas (nomor 2), tiga tetap apa adanya (nomor 1, 4, 6).

## Batas dan kejujuran penilaian

- Semua kueri di atas memberi hasil (tidak ada yang 0 hasil), tetapi kekuatan dukungannya berbeda-beda dan dinyatakan per usulan: dukungan langsung dan spesifik (tanggal, sentuh, kembali/navigasi lengket, kontras permukaan), dukungan gabungan kategori (label saklar), dan satu koreksi framing (chip 36px bukan pelanggaran WCAG web).
- Kueri design-system uji asap memberi pola "Enterprise Gateway" pada bagian pola halaman — bagian itu konteks situs pemasaran perusahaan dan TIDAK cocok untuk aplikasi kesehatan personal ini; yang dipakai dari keluaran itu hanya gaya "Data-Dense Dashboard" dan daftar periksa pra-serahnya. Ini contoh penerapan disiplin verifikasi kecocokan hasil skill dengan produk sebelum dipakai.
- Dokumen ini tidak mengubah Space, snapshot, tes, atau kontrak apa pun. Eksekusi usulan mengikuti batas wewenang agen Frontend QA UI/UX dan jendela larangan D12 seperti biasa.
