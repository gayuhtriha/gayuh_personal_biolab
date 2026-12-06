# Sistem Desain Glassmorphism + Dark Mode (OLED) — Space Salinan Gayuh BioLab Graph

Dokumen ini adalah rancangan tampilan untuk perombakan (overhaul) Space salinan "Gayuh BioLab Graph": semua permukaan menjadi seperti kaca buram gelap (glassmorphism) di atas latar hitam pekat khas layar OLED (dark mode OLED). Bahasa dokumen ini bahasa sehari-hari; istilah teknis selalu ditemani penjelasan awam.

Sifat dokumen: RANCANGAN SISTEM DESAIN untuk ronde perombakan ini. Dokumen ini tidak mengubah Space, data, angka, tes, DECISIONS.md, atau CHANGELOG.md. Bukti hitung kontrasnya dapat diaudit ulang dengan skrip pendamping `kontras_glass_oled.py` di folder yang sama.

---

## 1. Ringkasan keputusan

Atas perintah user tanggal 2 Desember 2026, tampilan Space salinan Gayuh BioLab Graph dirombak menjadi:

- **Latar dasar hitam pekat OLED `#000000`** — hitam murni. Di layar OLED, piksel hitam berarti piksel mati total: paling hemat baterai dan membuat kartu di atasnya terasa melayang.
- **Permukaan seperti kaca buram gelap (glassmorphism)** — kartu tidak lagi berwarna padat polos, melainkan tembus pandang sebagian dengan efek buram (blur) pada isi yang terlihat di belakangnya, garis tepi tipis terang, dan bayangan lembut. Kaca yang dipakai adalah **kaca berwarna gelap kebiruan**, bukan kaca putih seperti resep umum — alasannya terbukti dari hitungan kontras di Bagian 4: kaca putih membuat tulisan tidak terbaca saat ada isi terang bergulir di belakang kartu.
- **Semua warna tulisan dibuktikan dengan hitungan, bukan kira-kira.** Setiap warna teks di dokumen ini sudah dihitung rasio kontrasnya (ukuran seberapa jauh beda terang antara tulisan dan latarnya, menurut aturan WCAG 2.1 — patokan aksesibilitas internasional) terhadap tiga keadaan latar yang nyata, dan semuanya lulus syarat minimal 4,5:1 untuk teks biasa.

Tiga perbaikan tampilan kecil dari daftar usulan sebelumnya (dokumen `UX_PRO_MAX_PENERAPAN_PERTAMA.md`) sekalian dikerjakan pada ronde yang sama; catatannya ada di Bagian 5.

## 2. Dasar skill: hasil pencarian UI/UX Pro Max

Seluruh pencarian dijalankan lokal dengan alat skill "UI/UX Pro Max" (`~/workspace/custom-skills/ui-ux-pro-max/scripts/search.py`). Hasil skill berstatus saran penasihat; aturan proyek (bahasa awam, label terkunci tes, angka hanya dari snapshot terbit) tetap menang. Empat pencarian yang dijalankan:

### Pencarian 1 — gaya kaca gelap (domain style)

Perintah: `search.py "glassmorphism dark" --domain style` → 1 hasil, gaya **Glassmorphism** (berkas sumber styles.csv):

> Kata kunci: kaca buram (frosted glass), transparan, latar ter-blur, berlapis, kedalaman bertingkat. Warna utama: putih tembus pandang rgba(255,255,255, 0,1–0,3). Efek: blur latar 10–20px, garis tepi halus 1px rgba putih 0,2, pantulan cahaya, kedalaman bertingkat (Z-depth). Cocok untuk: dasbor keuangan, aplikasi gaya hidup, lapisan modal, navigasi. Risiko aksesibilitas: bersyarat — wajib cek kontras teks 4,5, navigasi papan ketik, fokus terlihat, dan gerak dikurangi (reduced motion). Daftar periksa penerapan: blur latar 10–20px, putih tembus 15–30%, garis tepi 1px terang, latar hidup terverifikasi, kontras teks 4,5:1 tercek.

**Penilaian kecocokan: DIPAKAI SEBAGIAN, dengan satu koreksi besar.** Rangka gayanya (blur 10–20px, garis tepi 1px rgba putih 0,2, permukaan berlapis untuk kartu dan navigasi) persis yang dibutuhkan produk ini — dasbor kesehatan personal termasuk keluarga "dasbor + aplikasi gaya hidup" yang disebut hasil ini. Tetapi **resep isi kaca putih 15–30% GUGUR** untuk aplikasi kita: kaca kita berada di atas isi yang bergulir dan kadang terang (grafik, peta rute), dan hitungan di Bagian 4 membuktikan tulisan di atas kaca putih jatuh ke rasio 1,01–2,06:1 pada keadaan terburuk — jauh di bawah syarat 4,5:1. Koreksinya: isi kaca diganti warna gelap kebiruan dengan kepekatan tinggi (Bagian 3), sedangkan blur, garis tepi, dan kewajiban cek kontras dari hasil ini dipertahankan apa adanya.

### Pencarian 2 — sistem desain menyeluruh (mode design-system)

Perintah: `search.py "health dashboard glassmorphism dark oled" --design-system -p "Gayuh BioLab"` (TANPA `--persist`, sesuai tugas) → keluaran gabungan:

> Pola halaman: "Real-Time / Operations Landing" (halaman pemasaran berisi hero, ajakan coba/demo, sinyal kepercayaan). Gaya: Glassmorphism (sama seperti Pencarian 1). Warna: utama `#1E293B`, latar `#0F172A`, teks `#F8FAFC`, teks redup `#94A3B8`, aksen `#22C55E`, garis tepi `#475569`, warna perusak (destructive) `#EF4444`, catatan "teknologi gelap + hijau status". Tipografi: Fira Code / Fira Sans ("dasbor, data, analitik, kode, teknis, presisi"). Efek kunci: blur latar 10–20px, garis tepi 1px rgba putih 0,2. Daftar periksa pra-serah: tanpa emoji sebagai ikon (pakai SVG Lucide), status diarahkan kursor (cursor-pointer) di semua elemen yang bisa diklik, transisi hover halus 150–300ms, kontras teks mode terang minimal 4,5:1, status fokus terlihat, hormati prefers-reduced-motion, responsif 375/768/1024/1440px.

**Penilaian kecocokan:**

- **DIPAKAI:** palet warnanya — teks `#F8FAFC`, teks redup `#94A3B8`, aksen hijau `#22C55E`, dan rona dasar `#0F172A` menjadi bahan token final (dengan peran yang disesuaikan, lihat Bagian 3); daftar periksa pra-serahnya cocok dengan aturan proyek yang sudah ada (0 emoji, ikon Lucide).
- **GUGUR — pola halaman "Real-Time / Operations Landing":** itu pola halaman pemasaran produk (hero, demo, ajakan kontak), bukan dasbor kesehatan personal satu pengguna yang dibuka dari HP. Tidak ada hero dan tidak ada ajakan coba di aplikasi ini. (Pola keluaran design-system memang perlu disaring: penerapan pertama skill ini juga menggugurkan pola "Enterprise Gateway" dengan alasan yang sama.)
- **GUGUR — latar `#0F172A` sebagai latar dasar:** user memerintahkan hitam OLED murni `#000000`. Warna `#0F172A` tidak dibuang — ia dipakai ulang sebagai **warna isi kaca** (rona gelap kebiruan yang membuat kaca tetap gelap di atas isi terang).
- **GUGUR — tipografi Fira Code / Fira Sans:** Fira Code adalah huruf monospace (lebar huruf sama semua, nuansa kode/programmer) — terasa teknis dan bertabrakan dengan mandat bahasa awam proyek ini. Tidak ada alasan kuat mengganti keluarga huruf yang sudah dipakai Space, jadi huruf yang ada **dipertahankan** (lihat Bagian 3).

### Pencarian 3 — palet warna gelap OLED (domain color)

Perintah: `search.py "dark oled health dashboard" --domain color` → 3 hasil (berkas sumber colors.csv):

> Hasil 1 — "Financial Dashboard": latar `#020617`, teks `#F8FAFC`, teks redup `#94A3B8`, aksen `#22C55E`, perusak `#EF4444`, catatan "latar gelap + penanda positif hijau". Hasil 2 — "Smart Home/IoT Dashboard": palet nyaris sama (latar `#0F172A`, kartu `#1B2336`, aksen `#22C55E`, teks redup `#94A3B8`), catatan "teknologi gelap + hijau status". Hasil 3 — "Patient Portal / Health Records": latar **terang** `#F0F9FF`, kartu putih, teks biru gelap, catatan "biru klinis + hijau kesehatan + merah siaga".

**Penilaian kecocokan:**

- **DIPAKAI:** Hasil 1 dan 2 saling menguatkan palet Pencarian 2 (teks `#F8FAFC`, redup `#94A3B8`, aksen `#22C55E`). Dari Hasil 1, warna `#020617` (nyaris hitam kebiruan) diadopsi sebagai **warna isi kaca dock navigasi** — paling pekat, karena dock melayang di atas guliran paling ramai.
- **GUGUR — Hasil 3 (Portal Pasien):** palet mode terang (latar biru sangat muda, kartu putih). Bertentangan langsung dengan perintah mode gelap OLED ronde ini, seberapa pun cocoknya jenis produknya.
- **GUGUR SEBAGIAN — merah perusak `#EF4444` sebagai teks:** dihitung di Bagian 4, merah ini hanya mencapai 3,51:1 di atas kartu kaca pada keadaan terburuk — di bawah syarat teks 4,5:1. Ia **tidak dipakai sebagai teks kecil di atas kaca**; peran "perlu perhatian serius" dipegang warna status prioritas yang lebih terang (rose `#FB7185`, 4,90:1) yang memang sudah menjadi bahasa warna proyek ini.
- **Tidak dipakai — kartu padat `#1B2336` / `#0E1223`:** perombakan ini mengganti kartu padat menjadi kaca; warna-warna kartu padat dari hasil ini gugur karena bentuk permukaannya yang berubah, bukan karena warnanya salah.

### Pencarian 4 — panduan tumpukan HTML/Tailwind (stack html-tailwind)

Perintah pertama: `search.py "glass blur backdrop border translucent surface" --stack html-tailwind` → **0 hasil** (alat menyatakan tidak ada kecocokan di basis datanya). Sesuai disiplin skill, dicoba sekali lagi dengan kata kunci lebih sederhana:

> Percobaan ulang A: `"backdrop blur" --stack html-tailwind` → tetap 0 hasil. Percobaan ulang B: `"dark mode" --stack html-tailwind` → 2 hasil, yang relevan: kategori Colors — "Dukung mode gelap dengan awalan `dark:`", contoh baik `dark:bg-gray-900 dark:text-white` (keparahan Sedang). Percobaan ulang C: `"border rounded shadow" --stack html-tailwind` → 3 hasil, yang relevan: kategori Cards — "Struktur kartu konsisten: `rounded-lg shadow-md p-6`; contoh baik `rounded-2xl shadow-lg p-6`; jangan campur gaya kartu yang tidak konsisten" dan "Kartu yang bisa diklik wajib punya umpan balik hover: `hover:shadow-lg transition-shadow`".

**Penilaian kecocokan:**

- **DIPAKAI:** aturan konsistensi kartu (satu gaya sudut membulat + bayangan untuk semua kartu — token radius dan bayangan di Bagian 3 mengikuti contoh baik `rounded-2xl shadow-lg`) dan kewajiban umpan balik hover pada kartu yang bisa diklik.
- **DIPAKAI SEBAGIAN:** panduan `dark:` — aplikasi ini **selalu gelap** atas perintah user (tidak ada mode terang yang ditukar), jadi awalan `dark:` tidak dipakai sebagai saklar; yang diambil adalah disiplinnya: semua warna dinyatakan sebagai token gelap yang konsisten, bukan campuran kelas terang/gelap.
- **DINYATAKAN JUJUR — tidak ada kecocokan basis data untuk kaca/blur di tumpukan ini:** kelas penerapan kaca di Tailwind (mis. `backdrop-blur-*` dan latar rgba lewat nilai arbitrer) **bukan** hasil basis data skill; rujukannya adalah kata kunci CSS dari Pencarian 1 (`backdrop-filter: blur(15px)`, `-webkit-backdrop-filter`, `border: 1px solid rgba(255,255,255,0.2)`), diterapkan dengan nilai token final Bagian 3. Ini panduan cadangan dari domain gaya, dinyatakan apa adanya.

## 3. Token final

Token adalah "bahan baku tampilan yang sudah dipatok": setiap kartu, tombol, dan grafik memakai nilai yang sama dari daftar ini, tidak mengarang warna sendiri-sendiri. Nilai rgba ditulis apa adanya karena itulah yang dibaca kode; penjelasan awamnya menyertai.

### 3.1 Latar dan permukaan kaca

| Token | Nilai | Penjelasan awam |
|---|---|---|
| Latar dasar OLED | `#000000` | Hitam murni untuk seluruh latar aplikasi. |
| Isi kartu kaca | `rgba(15, 23, 42, 0.82)` | Warna biru sangat gelap (rona `#0F172A` dari palet skill) dengan kepekatan 82%: 82% warna gelap, 18% isi di belakangnya masih tembus samar. Angka 82% ini hasil hitungan Bagian 4 — kepekatan terendah yang membuat SEMUA warna teks lulus 4,5:1 di semua latar. |
| Buram kartu (blur) | `backdrop-filter: blur(16px)` (+ awalan `-webkit-`) | Isi di belakang kartu diburamkan sejauh 16px (di dalam rentang 10–20px dari skill), supaya yang tembus hanya cahaya samar, bukan tulisan lain yang ikut terbaca. |
| Garis tepi kartu | `1px solid rgba(255, 255, 255, 0.20)` | Garis putih tipis 1px dengan kepekatan 20%, persis resep skill — penanda tepi kaca. Catatan jujur: garis ini sifatnya hiasan pemisah (kontras efektifnya terhadap permukaan ±1,85:1, memang tidak ditujukan sebagai pembawa makna); pemisahan kartu sesungguhnya ditopang bersama oleh rona isi kaca, garis tepi, dan bayangan. |
| Bayangan kartu | `0 8px 32px rgba(0, 0, 0, 0.45)` | Bayangan hitam lembut di bawah kartu agar terasa terangkat dari latar. Di atas latar hitam murni bayangan ini nyaris tak terlihat; perannya terasa di atas isi berwarna yang bergulir. |
| Sudut membulat kartu | `16px` (Tailwind `rounded-2xl`) | Mengikuti contoh baik konsistensi kartu dari Pencarian 4; semua kartu memakai sudut yang sama. |
| Isi kaca pekat (dock & lembaran/modal) | `rgba(2, 6, 23, 0.90)` | Warna nyaris hitam kebiruan (`#020617` dari Pencarian 3 Hasil 1) dengan kepekatan 90% — lebih pekat dari kartu karena permukaan ini melayang di atas guliran dan memuat navigasi penting. |
| Buram kaca pekat | `backdrop-filter: blur(20px)` (+ awalan `-webkit-`) | Batas atas rentang skill; guliran di belakang dock harus paling buram agar label navigasi selalu jelas. |
| Garis tepi kaca pekat | `1px solid rgba(255, 255, 255, 0.20)` | Sama dengan kartu, agar satu bahasa rupa. |

**Warna efektif permukaan** (warna yang benar-benar terlihat mata setelah kaca bercampur dengan isi di belakangnya — inilah yang dipakai hitungan kontras Bagian 4):

| Permukaan | Di atas hitam `#000000` | Di atas abu isi `#111827` | Di atas terang terburuk `#9CA3AF` |
|---|---|---|---|
| Kartu kaca (0,82) | `#0C1322` | `#0F1729` | `#283042` |
| Kaca pekat / dock (0,90) | `#020515` | `#040819` | `#111626` |

Kuncinya: bahkan di atas isi paling terang yang realistis, permukaan kaca final tetap gelap — karena itulah tulisan terang di atasnya selalu terbaca.

### 3.2 Teks, aksen, dan status

| Token | Nilai | Pemakaian |
|---|---|---|
| Teks utama | `#F8FAFC` | Judul, angka sorotan, isi utama. Putih keabu-abuan lembut, tidak menyilaukan seperti putih murni. |
| Teks sekunder (redup) | `#94A3B8` | Keterangan pendamping, label kecil, teks metadata. Ini warna redup dari palet skill — terbukti tetap lulus 4,5:1 di semua latar kaca final (paling tipis 5,15:1), jadi tidak perlu diterangkan lagi. |
| Aksen utama | `#22C55E` | Hijau untuk penanda aktif (mis. tab dock yang sedang dipilih), tautan/aksi utama, dan penanda positif. |
| Teks di atas aksen penuh | `#0F172A` (gelap) di atas isian `#22C55E` | Wajib gelap: hitungan membuktikan teks putih di atas hijau ini hanya 2,28:1 (GAGAL), sedangkan teks gelap mencapai 7,83:1 (LULUS). Tombol berisian hijau selalu berteks gelap. |
| Status baik | `#A3E635` (lime/hijau muda) | Tingkat "baik" — meneruskan bahasa warna tingkat proyek yang sudah berjalan (baik = lime). |
| Status perhatian | `#FBBF24` (amber/kuning keemasan) | Tingkat "perhatian" — meneruskan bahasa proyek (perhatian = amber). |
| Status prioritas | `#FB7185` (rose/merah muda) | Tingkat "prioritas" — meneruskan bahasa proyek (prioritas = rose). Warna dengan cadangan kontras paling tipis (4,90:1 pada keadaan terburuk): selalu tampil bersama teks penjelasnya, tidak pernah berdiri sebagai warna saja. |
| Teks di atas chip status penuh | `#000000` di atas isian lime/amber/rose | Bila status tampil sebagai chip berisian penuh, teksnya hitam: 13,93:1 (lime), 12,58:1 (amber), 7,80:1 (rose) — semua LULUS. |

Aturan tetap proyek yang tidak berubah oleh warna: **tingkat status selalu disertai tulisan** (chip berteks "Baik", "Perhatian", "Prioritas", atau kalimat penjelasnya) — warna tidak pernah menjadi satu-satunya pembawa makna.

### 3.3 Warna seri grafik

| Seri | Nilai | Pembedaan selain warna |
|---|---|---|
| Seri utama | `#38BDF8` (biru langit) | Garis utuh (solid), label langsung di ujung garis + entri legenda berteks. |
| Seri kedua | `#A78BFA` (ungu muda) | Garis putus-putus (dashed), label langsung + legenda berteks. |
| Seri ketiga / pembanding | `#FBBF24` (amber) | Garis titik-titik (dotted), label langsung + legenda berteks. |

Ketiga seri lulus 4,5:1 di semua latar kaca (minimum 6,16:1; 4,85:1; 7,90:1) — jauh di atas patokan 3:1 untuk elemen gambar bermakna. Sesuai lensa grafik piagam QA, makna seri **tidak mengandalkan warna saja**: gaya garis berbeda-beda, setiap seri punya label/legenda berteks, dan nilai dapat dibaca lewat label/tooltip seperti sebelumnya.

### 3.4 Tipografi

**Keluarga huruf yang sudah dipakai Space dipertahankan** — tidak ada pergantian huruf pada ronde ini. Usulan Fira Code / Fira Sans dari Pencarian 2 gugur (alasannya di Bagian 2: nuansa monospace-teknis bertabrakan dengan mandat bahasa awam, dan tidak ada kebutuhan yang dibuktikan hitungan untuk mengganti huruf). Yang tetap berlaku dari aturan proyek dan lensa skill: teks isi tidak lebih kecil dari 12px (basis ideal 16px di HP), jarak baris longgar (line-height ±1,5), dan angka sorotan boleh tampil besar — semua warna teks besar pun di dokumen ini tetap memenuhi 4,5:1, melebihi syarat 3:1 untuk teks besar.

### 3.5 Aturan elemen lengket (tidak menutupi isi)

Dua elemen lengket memakai token **kaca pekat** di atas: (1) dock navigasi bawah, dan (2) kontrol kembali lengket di halaman detail aktivitas (Bagian 5b). Aturan kerasnya, meneruskan penajaman di dokumen penerapan pertama:

- **Isi wajib diberi ruang penyeimbang:** bagian bawah isi halaman diberi bantalan (padding bawah) setidaknya setinggi dock ditambah jarak aman bawah layar (safe-area), dan bagian atas isi di halaman detail diberi jarak setara tinggi kontrol kembali lengket — supaya tidak ada kartu, angka, atau baris terakhir yang tersembunyi di balik permukaan lengket, pada guliran paling akhir sekalipun.
- Permukaan lengket selalu memakai kaca pekat 0,90 + blur 20px (bukan token kartu 0,82), karena di belakangnya selalu ada isi yang sedang bergerak.
- Sasaran sentuh tidak berubah: tombol dock dan kontrol kembali tetap memenuhi patokan proyek minimal 44px dengan jarak antar sasaran ≥8px.
- Perilaku kembali tetap dapat ditebak dan tidak merusak riwayat navigasi (tombol kembali aplikasi berperilaku sama seperti sebelumnya; yang berubah hanya rupanya dan sifat lengketnya).

## 4. Tabel bukti kontras (dihitung, bukan dikira)

Cara hitung (skrip `kontras_glass_oled.py`, rumus luminance relatif WCAG 2.1): warna efektif kaca dihitung dengan mencampur warna isi kaca dan latar di belakangnya menurut kepekatannya (alpha-compositing), lalu rasio kontras setiap warna teks dihitung terhadap warna efektif itu. Tiga latar belakang kaca: **(a)** hitam OLED `#000000`, **(b)** abu gelap khas isi kartu/grafik `#111827`, **(c)** kasus terburuk terang yang realistis di aplikasi gelap ini `#9CA3AF` (elemen grafik terang / area peta rute aktivitas). Syarat proyek: teks isi dan teks sekunder **≥ 4,5:1 di semua latar**. Angka di bawah memakai format Indonesia (koma desimal).

### 4.1 Mengapa resep kaca putih bawaan skill gugur

Kaca putih `rgba(255, 255, 255, 0.15)` (resep Pencarian 1) — warna efektifnya di atas latar (c) menjadi `#ABB1BB`, abu terang:

| Warna teks | (a) | (b) | (c) | Putusan |
|---|---|---|---|---|
| Teks utama `#F8FAFC` | 14,46 | 10,75 | 2,06 | GAGAL |
| Teks sekunder `#94A3B8` | 5,90 | 4,38 | 1,19 | GAGAL |
| Aksen `#22C55E` | 6,64 | 4,93 | 1,06 | GAGAL |
| Status prioritas `#FB7185` | 5,62 | 4,18 | 1,25 | GAGAL |

Semua warna runtuh pada latar (c): kaca putih meneruskan sebagian besar isi terang di belakangnya, sehingga "kaca" berubah menjadi permukaan terang dengan tulisan terang di atasnya. Karena itu isi kaca diganti warna gelap dan kepekatannya dinaikkan bertahap sampai lulus:

| Kepekatan isi kaca gelap `#0F172A` | Warna yang masih GAGAL di latar (c) |
|---|---|
| 0,72 | Teks sekunder 4,18; status prioritas 3,98; seri ungu 3,94 |
| 0,78 | Status prioritas 4,50 setelah pembulatan, tetapi nilai sebenarnya di bawah 4,5 (GAGAL); seri ungu 4,45 |
| **0,82 (FINAL)** | **Tidak ada — semua warna final LULUS di semua latar** |

### 4.2 Token final — kartu kaca `rgba(15, 23, 42, 0.82)`

Warna efektif: (a) `#0C1322` · (b) `#0F1729` · (c) `#283042`.

| Warna teks | (a) hitam | (b) abu isi | (c) terang terburuk | Putusan |
|---|---|---|---|---|
| Teks utama `#F8FAFC` | 17,73 | 17,08 | 12,61 | LULUS |
| Teks sekunder `#94A3B8` | 7,24 | 6,97 | 5,15 | LULUS |
| Aksen `#22C55E` | 8,14 | 7,84 | 5,79 | LULUS |
| Status baik `#A3E635` | 12,30 | 11,85 | 8,75 | LULUS |
| Status perhatian `#FBBF24` | 11,11 | 10,71 | 7,90 | LULUS |
| Status prioritas `#FB7185` | 6,89 | 6,64 | 4,90 | LULUS |
| Seri grafik utama `#38BDF8` | 8,66 | 8,34 | 6,16 | LULUS |
| Seri grafik kedua `#A78BFA` | 6,82 | 6,57 | 4,85 | LULUS |
| (Pembanding) merah skill `#EF4444` | 4,93 | 4,75 | 3,51 | GAGAL — tidak dipakai sebagai teks di atas kaca |

### 4.3 Token final — kaca pekat / dock `rgba(2, 6, 23, 0.90)`

Warna efektif: (a) `#020515` · (b) `#040819` · (c) `#111626`.

| Warna teks | (a) hitam | (b) abu isi | (c) terang terburuk | Putusan |
|---|---|---|---|---|
| Teks utama `#F8FAFC` | 19,39 | 19,04 | 17,21 | LULUS |
| Teks sekunder `#94A3B8` | 7,91 | 7,77 | 7,02 | LULUS |
| Aksen (label aktif) `#22C55E` | 8,90 | 8,74 | 7,90 | LULUS |
| Status baik `#A3E635` | 13,45 | 13,21 | 11,94 | LULUS |
| Status perhatian `#FBBF24` | 12,15 | 11,94 | 10,78 | LULUS |
| Status prioritas `#FB7185` | 7,54 | 7,40 | 6,69 | LULUS |
| Seri grafik utama `#38BDF8` | 9,47 | 9,30 | 8,40 | LULUS |
| Seri grafik kedua `#A78BFA` | 7,45 | 7,32 | 6,61 | LULUS |

Dock mempunyai cadangan kontras paling besar karena kepekatannya paling tinggi — sesuai perannya sebagai navigasi yang harus terbaca dalam keadaan guliran apa pun. Ini juga menjawab usulan lama soal latar dock tembus pandang (dokumen penerapan pertama, usulan 5): ukuran keberhasilannya memang kontras terbukti, dan di sini dock naik dari slate tembus 0,90 versi lama ke kaca pekat 0,90 berona nyaris hitam dengan blur 20px, terbukti minimum 7,02:1 untuk teks sekundernya. Perubahan kelas dock yang terkunci tes tetap mengikuti jalur kontrak tercatat yang ditangani koordinator ronde ini.

### 4.4 Bukti pendamping

- **Teks langsung di atas dasar OLED `#000000`** (area tanpa kaca): utama 20,07; sekunder 8,19; aksen 9,22; baik 13,93; perhatian 12,58; prioritas 7,80; seri utama 9,80; seri kedua 7,72 — semua LULUS.
- **Isian padat:** teks gelap `#0F172A` di atas aksen `#22C55E` = 7,83 LULUS; teks putih `#FFFFFF` di atas aksen yang sama = 2,28 GAGAL (dasar aturan teks gelap di Bagian 3.2); teks hitam di atas chip lime 13,93, amber 12,58, rose 7,80 — semua LULUS.
- **Catatan cadangan tertipis:** status prioritas rose di atas kartu kaca pada latar (c) = 4,90:1. Lulus, tetapi cadangannya paling kecil; karena itu rose tidak pernah tampil sebagai teks kecil sendirian tanpa pendamping teks status, dan bila tampil sebagai chip penuh dipakai pasangan teks hitam 7,80:1.

Seluruh angka di bagian ini dapat dihasilkan ulang persis dengan menjalankan `python3 kontras_glass_oled.py` di folder ini.

## 5. Catatan penerapan tiga usulan tampilan ronde ini

Tiga usulan dari dokumen `UX_PRO_MAX_PENERAPAN_PERTAMA.md` dikerjakan sekalian pada ronde perombakan ini. Ketiganya perubahan cara menampilkan, bukan perubahan isi.

### (a) Format tanggal lokal di kutipan pola

Tanggal mentah format mesin (contoh: `2026-11-24`) di kutipan pola "Analisis sesudah olahraga" diganti format tanggal Indonesia yang utuh: **`24 Nov 2026`** — hari, bulan singkat Bahasa Indonesia, tahun lengkap. Ini menutup satu titik yang belum patuh pada aturan format lokal proyek (A8) dan sejalan dengan hasil skill soal format tanggal mengikuti lokal pengguna. Yang berubah hanya cara tanggal ditulis; tanggalnya sendiri, angka pola, dan makna kutipannya sama persis.

### (b) Kontrol kembali lengket di halaman detail aktivitas

Halaman detail aktivitas panjang: sesudah membaca analisis di bagian bawah, pengguna tidak lagi harus menggulir jauh ke atas untuk pulang. Kontrol kembali kini **lengket** — selalu terjangkau selama menggulir — memakai token kaca pekat Bagian 3.5, dengan dua syarat yang sudah ditajamkan dokumen penerapan pertama: (1) isi diberi jarak penyeimbang setara tinggi kontrolnya supaya tidak ada isi yang tertutup, dan (2) perilaku kembalinya tetap dapat ditebak dan tidak merusak riwayat navigasi. Bentuk ini dipilih di atas alternatif "tautan kembali ke atas di akhir halaman" karena alternatif itu menambah satu langkah sebelum tombol kembali terlihat.

### (c) Label saklar "7 hari/14 hari"

Saklar Tren yang sebelumnya berlabel singkatan **`7H/14H`** kini berlabel utuh **`7 hari`** dan **`14 hari`**. Syarat bentuknya dari lensa skill (label kompak harus tetap utuh): kedua label tampil **satu baris utuh**, tidak terpotong dan tidak membungkus ke baris kedua, termasuk pada lebar HP tersempit yang didukung; bila suatu lebar tidak memuatnya, yang disesuaikan adalah ruang saklarnya — bukan labelnya yang disingkat lagi. Pilihan yang sedang aktif tetap ditandai dengan jelas (isian aksen + teks gelap sesuai aturan Bagian 3.2, bukan warna saja tanpa perbedaan bentuk/teks). Mengganti saklar tetap wajib mengubah seluruh bagian yang bergantung padanya bersama-sama (grafik, angka, dan statistik di bawahnya), sesuai aturan konsistensi keadaan interaksi proyek.

## 6. Batas

- **Perubahan presentasi murni.** Perombakan ini mengubah rupa: warna latar, permukaan, garis tepi, bayangan, blur, label tanggal, label saklar, dan sifat lengket kontrol. **Tidak ada angka, data, makna, rumus, atau hasil tes yang berubah.** Semua angka tetap dibaca dari snapshot terbit yang dihitung kode pipeline, persis seperti sebelumnya.
- **Label yang terkunci tes tetap verbatim** (ditulis persis apa adanya). Dokumen ini tidak mengganti nama istilah atau label apa pun yang dikunci tes; tiga usulan Bagian 5 adalah titik-titik yang memang sudah dinilai aman/berjalur pada dokumen penerapan pertama, dan perubahan kelas yang menyentuh kontrak terkunci (dock) mengikuti pencatatan keputusan koordinator ronde ini — bukan dokumen ini yang mengubah DECISIONS.md atau CHANGELOG.md.
- **Wilayah:** rancangan ini hanya untuk Space **salinan** Gayuh BioLab Graph. Produksi lama tidak disentuh.
- **Batas kejujuran hitungan:** kontras dihitung terhadap tiga latar representatif, termasuk kasus terburuk terang yang realistis untuk aplikasi ini (`#9CA3AF`). Isi yang lebih terang dari itu (mis. foto terang memenuhi layar penuh di belakang kartu) berada di luar keadaan realistis aplikasi gelap ini; bila kelak ada permukaan kaca yang melayang di atas foto, permukaannya wajib memakai token kaca pekat dan kontrasnya dihitung ulang dengan skrip yang sama sebelum dinyatakan lulus.
- **Gerak dan kinerja:** blur latar adalah efek yang memakan tenaga pemrosesan; pemakaiannya dibatasi pada kartu, dock, kontrol lengket, dan lembaran/modal — bukan pada setiap elemen kecil. Transisi tetap halus 150–300ms dan menghormati pengaturan gerak dikurangi (prefers-reduced-motion) sesuai daftar periksa skill.

## 7. Kepadatan "Data-Dense Dashboard" (tambahan perintah user, 2026-12-02 11:38 WIB)

Sesudah rancangan awal dokumen ini selesai, user memerintahkan arah tambahan yang masih satu perombakan: Dashboard dibuat **lebih padat informasi** mengikuti panduan skill untuk dasbor padat data. Bagian ini mencatat dasar pencariannya, token kepadatan final, dan pagar rekonsiliasinya. Token warna/kaca/kontras Bagian 3 TIDAK berubah oleh bagian ini.

### 7.1 Dasar pencarian skill

1. **Design-system** — `search.py "health dashboard data dense" --design-system -p "Gayuh BioLab" --density 9` (dial kepadatan 9/10 = "Dense / Dashboard"). Hasilnya menegaskan gaya **Data-Dense Dashboard**: banyak widget/grafik, kartu angka kunci (KPI), padding minimal, susunan grid, efisiensi ruang, visibilitas data maksimum; syarat aksesibilitasnya: kontras teks 4,5:1, fokus keyboard terlihat, dan menghormati gerak dikurangi (reduced-motion). Daftar periksa pra-serahnya sama dengan yang sudah dipakai Bagian 2.
2. **Domain style** — `search.py "data-dense dashboard" --domain style` → satu hasil aktif "Data-Dense Dashboard" dengan variabel teknis konkret: `--grid-gap: 8px`, `--card-padding: 12px`, `--font-size-small: 12px`, tinggi baris tabel 36px, padding kompak 8–12px, dan kata kunci penerapan "display: grid; gap: 8px; padding: 12px; font-size: 12–14px; compact card design".

### 7.2 Hasil yang gugur (dinyatakan, tidak diterapkan)

- **Pola halaman "Enterprise Gateway"** dari hasil design-system — pola halaman pemasaran perusahaan (hero, solusi per industri, logo klien, ajakan kontak sales); bukan dasbor kesehatan personal. Gugur, sama seperti penilaian Bagian 2.
- **Palet mode terang** pada hasil design-system (latar `#F8FAFC`, kartu putih) — bertentangan dengan perintah Dark OLED; palet final tetap Bagian 3. (Nada biru data + aksen amber pada hasil itu searah dengan warna seri grafik Bagian 3.4, jadi tidak ada konflik arah.)
- **Tipografi Fira Code/Fira Sans** — gugur dengan alasan yang sama seperti Bagian 2: huruf bernuansa kode/teknis, bertabrakan dengan mandat bahasa awam; huruf Space dipertahankan.

### 7.3 Token kepadatan final

- **Skala jarak padat:** kelipatan 8/12/16/24/32px. Jarak antar kartu dalam grid **8px** (mengikuti `--grid-gap` skill); padding dalam kartu **12px** (mengikuti `--card-padding` skill); jarak antar bagian Dashboard diperkecil ke anak tangga skala ini.
- **Grid ringkasan (At a Glance) desktop:** diperluas menjadi **3–4 kolom** pada lebar desktop, dan panel-panel informatif Dashboard disusun agar lebih banyak angka kunci terlihat dalam satu layar pertama tanpa menggulir. Hierarki tetap: angka kunci tetap paling menonjol di tiap kartu.
- **Per kartu tetap ramping** (mandat user yang lebih dulu berlaku): judul + satu baris ringkas + angka kunci menonjol; rincian tetap di expander. Kepadatan mengubah *berapa banyak panel tampil per layar dan kerapatan susunannya* — bukan mengembalikan kartu penuh kata.
- **Lantai ukuran teks:** teks isi **≥14px**; label kecil pendukung minimal **12px** (lantai `--font-size-small` skill). Kepadatan tidak dicapai dengan mengecilkan teks isi.
- **Kontrol tidak mengecil:** semua sasaran sentuh tetap **≥44px** dan jarak antar kontrol tetap **≥8px**; saklar, tombol, dan dock memakai ukuran yang sama seperti sebelum kepadatan diterapkan. Kepadatan dicapai lewat skala jarak dan susunan panel saja.
- **HP 390px:** kepadatan versi gawai — susunan utama tetap **satu kolom rapi**; grid petak statistik kecil boleh dua kolom hanya bila tiap petak tetap terbaca dan kontrol di dalamnya tetap ≥44px. Tanpa gulir menyamping. Kepadatan desktop tidak dipaksakan mentah ke HP.
- **Tab selain Dashboard** mengikuti skala jarak padat yang sama secara wajar, tanpa mengubah struktur, urutan makna, atau fungsi apa pun.

### 7.4 Pagar rekonsiliasi (yang menang bila bertabrakan)

Bila panduan kepadatan skill bertabrakan dengan aturan proyek, urutan menangnya: (1) angka/data/label verbatim dan fungsi utuh; (2) kontras ≥4,5:1 dan sasaran sentuh ≥44px; (3) mandat kartu ramping dan bahasa awam; (4) baru kemudian kepadatan. Penilaian apakah Dashboard padat ini tetap terasa tenang dan terbaca — bukan sesak — adalah bagian wajib QA Mode Pengguna sesudah pemasangan, di desktop maupun HP, dan hasilnya masuk bagian "Masukan UX (dari kursi pengguna)" pada laporan ronde ini.
