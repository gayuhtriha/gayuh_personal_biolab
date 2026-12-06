# Penerapan Pertama unslop — Audit Tingkat Dokumen atas Sistem Desain Salinan

Dokumen ini adalah penerapan pertama skill **unslop** (Damir Sokolovsky / @heydamir, github.com/heydamir/unslop, lisensi CC BY 4.0; terpasang lokal di `~/workspace/custom-skills/unslop/`, keputusan D120-G). Isinya: penilaian sistem desain Space salinan Gayuh BioLab Graph terhadap katalog tanda "slop" di `references/signs.md` milik skill itu.

**Cakupan dan batas (jujur sejak awal):** audit ini menilai **dokumen** — `docs/DESAIN_GLASS_OLED.md` (token tema final + bukti kontras), `docs/SPEC_UI_BLUEPRINT_V2.md` (spesifikasi kartu terakhir), dan token tema yang terdokumentasi dari ronde-ronde sesudahnya (gradien 8 lapis + animasi, terkunci tes AG55). Kode Space (CSS aktual) **tidak dibaca dan tidak diedit pada ronde ini**. Akibatnya ada tiga macam status jujur: tanda terbukti **ADA** di dokumen, terbukti **TIDAK ADA** (dokumen justru mengaturnya dengan benar), atau **BELUM TERVERIFIKASI** — dokumen diam soal itu, sehingga yang bisa dijanjikan hanyalah langkah periksa konkret pada ronde edit terpisah. Space tidak berubah oleh dokumen ini.

**Aturan kelas tindakan:**
- **(a) PERBAIKAN BEBAS** — tidak menabrak keputusan terkunci mana pun; perbaikan konkretnya disebutkan, dijalankan pada ronde edit Space terpisah.
- **(b) USULAN** — menabrak keputusan user yang terkunci (tema D105-G dst., token yang dikunci tes, mandat kepadatan). Dicatat untuk user; tidak diperbaiki sepihak.
- **(c) TIDAK BERLAKU** — kelompok/tanda memang bukan wilayah produk ini (aplikasi dasbor personal satu pengguna, Bahasa Indonesia arah kiri-ke-kanan, tanpa halaman pemasaran).

---

## Arah desain produk (lima baris unslop, penasihat)

unslop mewajibkan arah diturunkan dari produknya, bukan dari tren. Untuk aplikasi ini:

- **Produk.** Dasbor kesehatan personal satu orang dari data jam Garmin-nya sendiri; dibaca sekilas pagi dan malam, kebanyakan di HP.
- **Karakter.** Tenang, teliti, hangat seperlunya.
- **Dunia.** Instrumen pemantau di malam hari — kokpit gelap OLED, angka menyala secukupnya, tidak ada panggung pemasaran.
- **Momen.** Seri grafik berlabel teks dan angka kunci besar di kartu — kekayaan warna hidup di datanya. (Latar aurora adalah momen ambien yang *diputuskan user*; unslop akan menempatkan kekayaan hanya di isi — penyimpangan ini dicatat sadar di temuan (b) nomor 1.)
- **Tanda tangan.** Label sumber pada setiap wawasan ("dari datamu" / "berlaku umum dari literatur") dan chip status yang selalu berteks — kejujuran yang terlihat, khas produk ini.

## Ringkasan hitungan

Katalog signs.md berisi **78 tanda** dalam 11 kelompok. Hasil audit dokumen:

| Kelompok | Jumlah tanda | Ada → (a) bebas | Ada → (b) usulan | Tidak ada (bersih) | (c) Tidak berlaku |
|---|---|---|---|---|---|
| Permukaan & warna | 8 | 0 | 3 | 5 | 0 |
| Type (huruf) | 6 | 5 | 0 | 1 | 0 |
| Ikon | 5 | 2 | 0 | 3 | 0 |
| Spacing (jarak) | 5 | 2 | 0 | 3 | 0 |
| Copy (teks) | 7 | 1 | 0 | 6 | 0 |
| Komponen | 9 | 0 | 2 | 7 | 0 |
| Landing & hero | 9 | 0 | 0 | 0 | 9 |
| Visual | 5 | 0 | 1 | 3 | 1 |
| Motion (gerak) | 6 | 1 | 2 | 3 | 0 |
| Kanan-ke-kiri (RTL) | 14 | 0 | 0 | 0 | 14 |
| Kesan templat | 4 | 0 | 0 | 3 | 1 |
| **Total** | **78** | **11** | **8** | **34** | **25** |

Bacaan singkatnya: desain terdokumentasi kita **bersih untuk 34 tanda** (termasuk seluruh kelompok copy dan hampir seluruh komponen), **25 tanda tidak berlaku** untuk jenis produk ini, **11 tanda menghasilkan perbaikan bebas** (hampir semuanya hal tingkat kode yang belum diatur dokumen — bukan pelanggaran tema), dan **8 tanda bertabrakan dengan keputusan user yang terkunci** sehingga hanya bisa menjadi usulan. Tidak ada satu pun temuan yang merupakan angka karangan atau pelanggaran aturan kejujuran data.

---

## 1. Permukaan & warna (8 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Gradien ungu→biru / violet→pink pada latar, kartu, tombol, nav aktif | **ADA di latar saja** — kartu, tombol, dan nav aktif kita justru permukaan netral/aksen padat | Latar aplikasi: gradien aurora 8 lapis biru→indigo→violet→langit→teal→hijau + amber + rose (dirujuk SPEC_UI baris pembuka "gradien animasi yang berlaku"; token dikunci tes AG55). Isi kartu `rgba(15,23,42,0.82)`, tombol aksen padat `#22C55E`, nav aktif aksen padat (DESAIN §3.1–3.2) | **(b) USULAN** — gradien latar adalah perintah user berjenjang (pengayaan 4→8 lapis, 2026-12-02 12:03) dan dikunci tes. Usulan unslop (latar netral tenang) dicatat; hanya berubah bila user mengganti arah latar |
| 2 | Teks bergradien pada judul, angka, logo | **TIDAK ADA** | Semua teks warna padat: utama `#F8FAFC`, sekunder `#94A3B8` (DESAIN §3.2) | — bersih |
| 3 | Glow berwarna, pill bercahaya, drop-shadow pada emoji | **TIDAK ADA** di komponen | Bayangan kartu hitam netral `rgba(0,0,0,0.45)` (DESAIN §3.1); tidak ada pill bercahaya; 0 emoji. Glow satu-satunya adalah lapisan latar — dinilai di tanda 4 kelompok ini dan kelompok Motion | — bersih (untuk komponen) |
| 4 | Sapuan warna radial / blob buram di belakang isi | **ADA, disengaja** | Lapisan cahaya gradien di belakang kartu kaca — justru alasan kartu kaca terlihat (ronde perbaikan visibilitas kaca) | **(b) USULAN** — elemen yang sama dengan tanda 1; bagian dari keputusan latar terkunci |
| 5 | Garis tepi neon / berwarna kontras tinggi | **TIDAK ADA** | Garis tepi putih netral 1px `rgba(255,255,255,0.20)` (DESAIN §3.1). Catatan jujur: kepekatan 20% di atas rentang saran unslop (6–10%), tetapi 20% adalah resep kaca yang dikunci token (dari basis UI/UX Pro Max + D105-G/AG55) — dicatat sebagai penyimpangan kecil yang disadari, bukan tanda neon | — bersih, dengan catatan |
| 6 | Banyak rona mirip untuk teks (lima lavender) | **TIDAK ADA** | Tepat dua peran teks netral + warna status bermakna (DESAIN §3.2) — lebih ketat dari pakem unslop (tiga peran) | — bersih |
| 7 | Semua elemen disorot, tidak ada yang menonjol | **TIDAK ADA** | Satu aksen `#22C55E` untuk penanda aktif/aksi utama/positif; warna status selalu bermakna + berteks (DESAIN §3.2) | — bersih |
| 8 | Kartu kaca dengan sorotan putih dalam + bayangan berwarna | **ADA sebagian** — bentuk kacanya ada; bayangan kita hitam netral (sesuai unslop); kilau tepi atas ada (dari ronde visibilitas kaca) | Seluruh kartu aplikasi (DESAIN §3.1) | **(b) USULAN** — kaca adalah inti perintah overhaul user ("Glassmorphism + Dark OLED", 2026-12-02 11:25). Keberatan inti unslop (kaca mengorbankan keterbacaan) sudah dijawab desain kita dengan bukti: resep kaca putih gugur di hitungan (teks sekunder 1,19:1) dan diganti kaca gelap pekat — semua teks final ≥4,90:1 (DESAIN §4). Mengganti kaca menjadi permukaan polos = mengganti keputusan user |

## 2. Type / huruf (6 tanda)

Kelompok ini adalah sumber perbaikan bebas terbanyak — bukan karena tema kita salah, melainkan karena dokumen desain memang belum mengatur huruf sedalam warna.

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Judul berbobot 800/900 | **BELUM TERVERIFIKASI** — dokumen tidak mengatur bobot huruf sama sekali | DESAIN §3.4 hanya menetapkan keluarga huruf dipertahankan + lantai ukuran | **(a) PERBAIKAN BEBAS** — ronde edit: periksa CSS Space; tetapkan aturan tertulis "judul maksimal 600, isi 400/500" di dokumen desain dan turunkan bobot yang melebihi. Tema terkunci tidak mengunci bobot huruf, jadi ini bebas |
| 2 | Label huruf besar (UPPERCASE) dengan tracking lebar | **TIDAK ADA** | Label terdokumentasi semuanya kalimat biasa: "7 hari", "Arti istilah", "Target tidur malam ini 21:13" (DESAIN §5, SPEC_UI) | — bersih |
| 3 | Terlalu banyak ukuran & bobot dalam satu layar | **SEBAGIAN diatur** — skala jarak terdokumentasi (8/12/16/24/32), skala huruf belum | DESAIN §3.4 + §7.3 | **(a) PERBAIKAN BEBAS** — ronde edit: petakan ukuran huruf aktual dari kode menjadi skala tertulis (mis. 12/14/16/20/28) di dokumen desain; nilai di luar skala dirapikan |
| 4 | Angka format campur; angka tidak tabular | **TIDAK ADA untuk format campur** — format angka Indonesia terkunci proyek (koma desimal, satu format di seluruh aplikasi). **Satu celah kecil:** `tabular-nums` belum disebut di dokumen | DESAIN §3.4 tidak menyebut angka tabular | **(a) PERBAIKAN BEBAS (ringan)** — ronde edit: pastikan kolom angka (Tren, Diagnostik, tabel) memakai `font-variant-numeric: tabular-nums` dan tuliskan di DESAIN §3.4 |
| 5 | Letter-spacing negatif pada teks kecil | **BELUM TERVERIFIKASI** — dokumen diam | — | **(a) PERBAIKAN BEBAS** — ronde edit: periksa CSS; spacing negatif pada teks kecil dinolkan/dilonggarkan bila ditemukan |
| 6 | Italic untuk penekanan | **BELUM TERVERIFIKASI** — dokumen diam | — | **(a) PERBAIKAN BEBAS** — ronde edit: periksa; penekanan italic di teks UI diganti warna/bobot bila ditemukan |

## 3. Ikon (5 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Emoji sebagai ikon navigasi/label/status | **TIDAK ADA** | Aturan proyek 0 emoji; daftar periksa yang diadopsi DESAIN §2: "tanpa emoji sebagai ikon (pakai SVG Lucide)" | — bersih |
| 2 | Emoji di dalam pill & hitungan | **TIDAK ADA** | Sama seperti di atas; chip status berteks kata, bukan emoji (DESAIN §3.2) | — bersih |
| 3 | Ikon banyak ukuran & warna | **BELUM TERVERIFIKASI penuh** — set-nya satu (Lucide), ukuran/stroke belum ditulis di dokumen | DESAIN §2 (daftar periksa) | **(a) PERBAIKAN BEBAS** — ronde edit: samakan ikon 16/18px, stroke 1,5, warna mengikuti peran teks; tuliskan sebagai token |
| 4 | Ikon bergeser dari kolomnya | **BELUM TERVERIFIKASI** — dokumen diam | Baris daftar (dock, daftar aktivitas, glosarium) | **(a) PERBAIKAN BEBAS** — ronde edit: lebar kotak ikon seragam + jarak ke label tetap (8/10px) di semua baris daftar |
| 5 | Sparkle ✨ untuk AI | **TIDAK ADA** | Tab Tanya AI tanpa sparkle/emoji (aturan 0 emoji) | — bersih |

## 4. Spacing / jarak (5 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Nilai liar di luar skala (mt-[13px] dst.) | **TIDAK ADA** di tingkat dokumen | Skala jarak terdokumentasi kelipatan 4: 8/12/16/24/32; padding kartu 12, gap grid 8 (DESAIN §7.3). Catatan: padding kartu 12 lebih rapat dari pakem unslop (20–24) — itu mandat kepadatan data user (DESAIN §7), bukan nilai liar | — bersih, dengan catatan |
| 2 | Baris satu daftar beda tinggi/gap | **BELUM TERVERIFIKASI** — dokumen tidak menetapkan tinggi baris per daftar | Daftar aktivitas, baris glosarium, baris Tren | **(a) PERBAIKAN BEBAS** — ronde edit: satu tinggi baris + satu gap per daftar; samakan yang menyimpang |
| 3 | Kelompok lebih dekat ke tetangga daripada ke isinya | **BELUM diatur tertulis** — skala ada, aturan pengelompokannya belum | DESAIN §7.3 | **(a) PERBAIKAN BEBAS** — tuliskan aturan "jarak di dalam kelompok < jarak antar kelompok" ke dokumen desain dan terapkan saat edit (label lebih dekat ke isinya daripada ke bagian di atasnya) |
| 4 | Padding tidak rata antar kartu sejenis | **TIDAK ADA** | Satu token padding kartu 12px untuk semua kartu (DESAIN §7.3) | — bersih |
| 5 | Celah kosong besar di atas bagian, sesak di bawahnya | **TIDAK ADA** menurut maksud desain | Mandat kepadatan justru mengisi layar pertama secara terukur (DESAIN §7.3); verifikasi visualnya adalah bagian tetap QA Mode Pengguna | — bersih |

## 5. Copy / teks (7 tanda)

Kelompok terbersih kita — mandat bahasa awam + kejujuran data proyek memang sejalan dengan pakem unslop.

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Judul sapaan ("Selamat datang kembali, …!") | **TIDAK ADA** | Judul layar menamai konteks (Dashboard, Tren, tanggal), bukan menyapa | — bersih |
| 2 | Tanda seru & "!!" | **TIDAK ADA** | Label terdokumentasi di SPEC_UI semuanya pernyataan polos tanpa tanda seru | — bersih |
| 3 | Perubahan tanpa pembanding ("+12%!!") | **TIDAK ADA** | Aturan kejujuran proyek: setiap perbandingan membawa rujukan (baseline, jumlah malam n, label keyakinan) — terlihat di seluruh SPEC_UI (label metode ACWR ganda, "perkiraan rumus", label sumber Brief Malam) | — bersih |
| 4 | Placeholder bertele-tele ("Search anything...") | **BELUM TERVERIFIKASI** — teks placeholder tidak terdokumentasi di dua dokumen ini | Kolom Tanya AI, pencarian glosarium | **(a) PERBAIKAN BEBAS** — ronde edit: periksa placeholder aktual; persingkat menjadi label pendek. Placeholder bukan label terkunci tes |
| 5 | Kata hype (supercharge, seamless, magic, …) | **TIDAK ADA** | Mandat bahasa awam proyek; label SPEC_UI faktual ("Pulih dulu", "Lelah menumpuk") | — bersih |
| 6 | Titik di akhir label & tombol | **TIDAK ADA** di dokumen | Seluruh label contoh di SPEC_UI tanpa titik akhir | — bersih |
| 7 | Data tampak palsu ("$123,456", "[X]") | **TIDAK ADA — justru kebalikannya** | Semua angka dihitung kode pipeline dari data Garmin nyata dan dibaca dari snapshot; status kosong ditampilkan jujur tanpa angka karangan (SPEC_UI kartu 1 & 11) | — bersih (kekuatan desain kita) |

## 6. Komponen (9 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Pill bercahaya untuk hitungan/status | **ADA sebagian** — chip status kita berisian penuh (bentuk pill), tetapi **tidak bercahaya** | Chip status lime/amber/rose + teks hitam (DESAIN §3.2) | **(b) USULAN** — bentuk chip adalah bahasa status proyek yang terkunci token (selalu berteks; kontras chip terhitung 7,80–13,93:1). Usulan unslop (teks mono tenang menggantikan pill) dicatat; mengubahnya = mengubah token terkunci |
| 2 | Lencana PRO / New ✨ / Beta 🚀 di mana-mana | **TIDAK ADA** | Tidak ada lencana pemasaran di aplikasi personal ini | — bersih |
| 3 | Semua elemen pill penuh (radius tidak menurut ukuran) | **TIDAK ADA** untuk permukaan besar | Radius kartu 16px (`rounded-2xl`), bukan pill (DESAIN §3.1). Catatan: radius kontrol kecil tidak dirinci di dokumen — ikut terverifikasi pada ronde edit bersama Type/Ikon, tanpa hitungan terpisah | — bersih, dengan catatan |
| 4 | Grafik batang pelangi / bercahaya / label hari huruf besar | **TIDAK ADA** | Seri grafik maksimal 3, dibedakan gaya garis (utuh/putus/titik) + label teks + legenda; label tanggal format Indonesia (DESAIN §3.3, §5a) | — bersih |
| 5 | Semua grafik memakai banyak rona aksen, tidak ada yang memimpin | **TIDAK ADA** | Warna seri masing-masing bermakna satu seri data, bukan rona satu aksen; pendamping gaya garis + label membuat makna tidak bergantung warna saja (DESAIN §3.3) | — bersih |
| 6 | Sparkline/mini-bar ditambahkan ke setiap kartu angka | **TIDAK ADA** di dokumen | Mandat kartu ramping proyek: judul + satu baris ringkas + angka kunci menonjol (SPEC_UI pembuka) — tidak ada sparkline yang dimandatkan | — bersih |
| 7 | Kartu-kartu sama lebar berdampingan, isi sejenis semua | **ADA** | Grid At a Glance desktop 3–4 kolom kartu KPI sejenis (DESAIN §7.3) | **(b) USULAN** — grid seragam adalah mandat kepadatan data user (perintah 2026-12-02 11:38 + DESAIN §7). Usulan unslop (ritme lebar bervariasi, satu grafik utama memimpin) dicatat sebagai ketegangan sadar antara "padat data" dan "anti-templat" |
| 8 | Logo berupa ubin gradien + sparkle + wordmark gradien | **TIDAK ADA** | Merek internal "Gayuh BioLab" berupa teks (terkunci tes merek, anchor A3); tidak ada ubin gradien/sparkle | — bersih |
| 9 | Tanda logo berupa bola gradien/orb mengkilap/titik bercahaya | **TIDAK ADA** | Sama seperti di atas | — bersih |

## 7. Landing & hero (9 tanda) — (c) TIDAK BERLAKU seluruhnya

Aplikasi ini dasbor personal satu pengguna yang dibuka dari HP; tidak ada halaman pemasaran, hero, atau ajakan bertindak. Kesembilan tanda kelompok ini (lencana pill di atas headline, headline generik produk, gradien/shimmer headline, blob melayang di belakang hero, semua bertumpuk di tengah, tiga tombol/lebih, klaim "dipercaya 10.000+ tim", parallax gulir, kartu fitur ber-emoji) tidak mempunyai lokasi di produk ini. Satu-satunya yang layak dicatat: judul layar kita menamai konteks/datanya sendiri (tanda "headline generik" gugur juga secara isi — lihat kelompok Kesan templat).

## 8. Visual (5 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Blob 3D mengkilap / orb / nebula ungu sebagai visual utama | **ADA dalam bentuk kerabat terdekatnya** — tidak ada visual hero, tetapi lapisan cahaya warna buram di latar adalah elemen yang sama yang diburu tanda ini | Latar aplikasi (elemen yang sama dengan Permukaan #1/#4) | **(b) USULAN** — satu elemen, satu keputusan terkunci; tidak dihitung sebagai temuan terpisah dari latar |
| 2 | Robot stok / otak bercahaya / hologram untuk AI | **TIDAK ADA** | Tab Tanya AI tanpa citra robot/otak | — bersih |
| 3 | Teks/tombol/logo palsu terbakar di dalam gambar | **TIDAK ADA** | Aplikasi tidak memakai gambar hasil generasi; grafik digambar dari data | — bersih |
| 4 | Gambar bertepi keras, hitamnya beda dari halaman | **TIDAK BERLAKU** | Tidak ada gambar sisipan di aplikasi | (c) |
| 5 | Visual di setiap bagian | **TIDAK ADA** | Tidak ada visual dekoratif per bagian; yang tampil adalah data | — bersih |

## 9. Motion / gerak (6 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | animate-pulse/ping atau **glow bernapas** pada benda yang tidak live | **ADA, disengaja** | Lapisan latar: "glow bernapas 18 detik" + drift aurora 90 detik (perintah animasi dinamis user, 2026-12-02 12:32; dirujuk SPEC_UI sebagai "gradien animasi"). Catatan penyeimbang: `prefers-reduced-motion` dihormati — keadaan statis tenang — dan kontras terbukti di semua fase gerak (terburuk 5,72:1 ≥ 4,5:1) | **(b) USULAN** — tabrakan paling langsung dengan pakem unslop, dan paling jelas pula statusnya: keputusan user eksplisit. Dicatat, tidak diubah sepihak |
| 2 | transition-all & hover:scale pada kartu/tombol | **BELUM TERVERIFIKASI penuh** — dokumen menetapkan transisi 150–300ms dan kewajiban umpan balik hover (DESAIN §6; daftar periksa §2 memakai properti bernama `transition-shadow`), tetapi tidak melarang `transition-all` secara tertulis | CSS Space (di luar cakupan dokumen) | **(a) PERBAIKAN BEBAS** — ronde edit: audit CSS; `transition-all` diganti properti bernama (color/background/border/opacity/transform); pastikan tidak ada `hover:scale` pada kartu/tombol (tekan = scale turun kecil tetap boleh) |
| 3 | Pegas memantul / overshoot pada UI sederhana | **TIDAK ADA** di dokumen | Transisi terdokumentasi halus 150–300ms (DESAIN §6) | — bersih |
| 4 | Semua elemen terbang masuk saat muat dari arah berbeda | **TIDAK ADA** di dokumen | Tidak ada animasi masuk per kartu yang dimandatkan | — bersih |
| 5 | Parallax, loop melayang, elemen bergerak saat gulir | **ADA sebagian** — parallax gulir TIDAK ADA; loop ambien terus-menerus ADA (drift aurora, elemen yang sama dengan tanda 1) | Latar aplikasi | **(b) USULAN** — dirujuk silang ke tanda 1 kelompok ini; satu elemen, satu keputusan |
| 6 | Menggerakkan width/height/top/left | **TIDAK ADA** | Animasi latar terdokumentasi hanya transform/opacity, tanpa pergeseran tata letak (ronde gradien dinamis) — justru persis pakem unslop | — bersih |

## 10. Kanan-ke-kiri / RTL (14 tanda) — (c) TIDAK BERLAKU seluruhnya

UI aplikasi ini Bahasa Indonesia dengan arah kiri-ke-kanan penuh; tidak ada konten Arab/Ibrani, tidak ada kebutuhan `dir="rtl"`. Keempat belas tanda kelompok ini (penjajaran teks Arab, cermin tata letak, properti logis, arah panah, arah isian progress, letter-spacing Arab, italic/bold palsu Arab, pilihan huruf Arab, campuran sistem digit, isolasi bidi, tinggi baris Arab, tanda baca Arab, hype/sapaan Arab, perlakuan teks kutipan suci) tidak mempunyai lokasi. Bila suatu hari aplikasi ini diterjemahkan ke bahasa RTL, berkas `references/rtl.md` milik skill adalah rujukan yang ditunjuk katalognya — dicatat di sini agar tidak hilang.

## 11. Kesan templat (4 tanda)

| # | Tanda | Status | Lokasi / bukti | Kelas & tindakan |
|---|---|---|---|---|
| 1 | Halaman abu murni #161616 + Inter + warna merek lama di satu tombol, padahal dunia produknya hangat/terang | **TIDAK ADA** | Latar `#000000` + kaca berona biru + aksen hijau kesehatan (DESAIN §3). Rona dingin memang dunia produk ini (instrumen malam), bukan abu templat. Keluarga huruf dipertahankan dari Space (bukan dipilih asal), Fira ditolak beralasan (DESAIN §2) | — bersih, dengan catatan |
| 2 | Headline tetap cocok bila nama produk ditukar | **TIDAK ADA** | Isi aplikasi adalah data personal user sendiri dengan kata bendanya sendiri (tidur, detak istirahat, beban latihan) — tidak bisa dipindah ke produk lain | — bersih |
| 3 | Visual hero berupa kotak kosong / gambar generik | **TIDAK BERLAKU** | Tidak ada hero (lihat kelompok 7) | (c) |
| 4 | Setiap produk mendapat tata letak, huruf, palet yang sama | **TIDAK ADA** | Arah desain diturunkan dari produk ini (lima baris di kepala dokumen) dan beberapa resep generik skill justru ditolak beralasan di DESAIN §2 (pola landing, palet terang, Fira) | — bersih |

---

## Tiga temuan terpenting

1. **Latar gradien aurora 8 lapis + glow bernapas adalah tabrakan terbesar — dan ia keputusan user, bukan cacat.** Inti skill unslop adalah anti-gradien/anti-glow/anti-wash; latar kita adalah persis benda itu, dibangun berjenjang atas tiga perintah user terpisah dan dikunci tes AG55, dengan kontras terbukti di semua fase gerak. Kelasnya (b) USULAN: audit ini mencatat ketegangannya secara resmi supaya keputusan arah latar kelak diambil dengan sadar, bukan karena tidak ada yang menandai. (Permukaan #1/#4, Visual #1, Motion #1/#5 — satu elemen.)
2. **Kartu kaca: bentuknya "slop" menurut katalog, isinya sudah menjawab keberatan katalog.** unslop menyebut glass sebagai tren pengganti yang harus dihindari. Desain kita memang kaca — tetapi varian gelap-pekat yang lahir dari bukti hitung (resep kaca putih bawaan skill lain gugur 1,19:1; final semua teks ≥4,90:1), bayangan hitam netral, dan garis tepi netral. Jadi yang tersisa sebagai usulan (b) murni soal selera bentuk yang sudah diputuskan user, bukan soal kualitas baca. (Permukaan #8.)
3. **Hasil kerja nyata audit ini adalah 11 perbaikan bebas tingkat kode/dokumen — huruf, ikon, jarak baris, placeholder, transisi.** Tema besar kita bersih atau terkunci; yang belum diatur justru hal kecil yang tidak pernah ditulis: bobot huruf, skala huruf, angka tabular, letter-spacing, italic, ukuran/stroke ikon, keseragaman baris daftar, aturan jarak kelompok, placeholder kolom tanya, dan larangan `transition-all`. Semuanya (a) PERBAIKAN BEBAS: tidak menabrak satu pun keputusan terkunci, dan daftarnya di bawah ini siap menjadi isi ronde edit Space terpisah.

Catatan temuan (b) keempat yang layak disebut: **grid kartu KPI seragam 3–4 kolom** (Komponen #7) adalah risiko "kesan templat" yang paling masuk akal untuk ditinjau user suatu hari — tetapi ia lahir dari mandat kepadatan data user sendiri, jadi statusnya usulan, bukan koreksi.

## Daftar perbaikan bebas (a) — bahan ronde edit Space terpisah

1. Bobot huruf: aturan tertulis judul ≤600, isi 400/500; turunkan yang melebihi (Type #1).
2. Skala huruf: petakan ukuran aktual menjadi skala tertulis di dokumen desain; rapikan nilai liar (Type #3).
3. Angka tabular: `tabular-nums` pada kolom angka + tuliskan di DESAIN §3.4 (Type #4).
4. Letter-spacing teks kecil: nolkan/positifkan bila negatif ditemukan (Type #5).
5. Italic penekanan di UI: ganti warna/bobot bila ditemukan (Type #6).
6. Ikon: satu ukuran 16/18px, stroke 1,5, warna peran teks; jadikan token (Ikon #3).
7. Kolom ikon: lebar kotak ikon seragam + gap label tetap 8/10px di baris daftar (Ikon #4).
8. Baris daftar: satu tinggi + satu gap per daftar (Spacing #2).
9. Aturan jarak kelompok: "dalam kelompok < antar kelompok" ditulis ke dokumen desain + diterapkan (Spacing #3).
10. Placeholder kolom Tanya AI & pencarian glosarium: persingkat (Copy #4).
11. Transisi: ganti `transition-all` dengan properti bernama; pastikan tanpa `hover:scale` pada kartu/tombol (Motion #2).

## Daftar usulan (b) — untuk user, tidak dijalankan sepihak

1. Arah latar: gradien aurora 8 lapis + glow bernapas vs latar netral tenang ala unslop (satu paket keputusan dengan nomor 2).
2. Bentuk permukaan: kartu kaca vs permukaan terangkat polos ber-hairline.
3. Chip status berisian pill vs teks tenang.
4. Grid KPI seragam vs ritme lebar bervariasi dengan satu grafik memimpin.

## Langkah berikutnya

Ronde ini berhenti di audit + klasifikasi, sesuai mandat: Space tidak diedit. Perbaikan bebas di atas menjadi satu ronde edit Space terpisah (dengan QA Mode Pengguna + bukti kontras ulang seperti biasa); usulan (b) menunggu keputusan user. Pada ronde QA berikutnya, katalog signs.md menjadi daftar periksa tambahan tetap agen Frontend QA UI/UX (piagam, bagian Skill Pendukung — unslop, D120-G).
