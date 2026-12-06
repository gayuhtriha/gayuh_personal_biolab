// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 16 dari 27; perilaku identik, hanya struktur berkas.







import { temaCampurDiAtas, temaRasioKontras } from "./libS15";



// Latar nyata di belakang KACA KARTU (revisi "kaca terlihat" +
// "gradien lebih kaya"): hitam OLED + titik-titik puncak pendar
// gradien .latar-glow (8 lapis) hasil sampel geometri skrip — titik
// paling terang #132548 lum 0,019 (tumpang tindih biru+indigo+langit
// kanan atas), puncak biru #0C214F, puncak indigo #172046, puncak
// langit #122540, sudut amber #381F02, puncak ungu #120C20, puncak
// hijau #071717, puncak teal #071719, puncak mawar #14090F. Kartu
// mengalir di dalam halaman sehingga di belakangnya hanya ada latar
// berpendar ini — bukan isi terang.
export const TEMA_LATAR_UJI = ["#000000", "#132548", "#0C214F", "#172046", "#122540", "#381F02", "#120C20", "#071717", "#071719", "#14090F"] as const;

// Latar di belakang elemen KACA PEKAT lengket: set gradien yang sama
// DITAMBAH isi gelap & terang terburuk #9CA3AF, karena di belakang
// elemen lengket bergulir isi aplikasi yang bisa terang (peta rute,
// gelembung chat aksen) — warisan set uji dokumen desain Bagian 4.
export const TEMA_LATAR_UJI_PEKAT = [...TEMA_LATAR_UJI, "#111827", "#9CA3AF"] as const;

export function temaKontrasTerburuk(teksHex: string, isiKaca: string, latarUji: readonly string[] = TEMA_LATAR_UJI): number {
  return Math.min(...latarUji.map((latar) => temaRasioKontras(teksHex, temaCampurDiAtas(isiKaca, latar))));
}

// ---------- Sapuan penjelasan jargon (mandat user 2026-12-02 09:17) ----------
// Glosarium terpusat "Arti istilah": setiap istilah teknis yang tampil
// ke user ditemani penjelasan bahasa awam 1–2 kalimat, dikelompokkan
// per tema. Nama istilah yang TERKUNCI tes (label skenario, label F04
// kata-per-kata, judul F01) TIDAK diganti di sini — glosarium hanya
// menambah penjelasan di samping nama aslinya. Salinan identik di
// klien & server; dibuktikan tes AG50.
export interface GlosariumIstilah {
  kata: string;
  arti: string;
}

export interface GlosariumKelompok {
  tema: string;
  istilah: GlosariumIstilah[];
}

export const GLOSARIUM: GlosariumKelompok[] = [
  {
    tema: "Tubuh & pemulihan",
    istilah: [
      { kata: "Body Battery", arti: "Perkiraan cadangan energi tubuhmu menurut Garmin, dari 0 (habis) sampai 100 (penuh). Angkanya naik saat kamu tidur dan beristirahat, lalu turun saat beraktivitas dan saat tubuh tegang." },
      { kata: "HRV (variasi detak jantung)", arti: "Selisih waktu yang sangat kecil di antara detak jantung yang berurutan, diukur dalam milidetik (ms) terutama saat tidur. HRV yang stabil atau lebih tinggi dari kebiasaanmu umumnya tanda tubuhmu pulih dengan baik." },
      { kata: "Detak jantung istirahat", arti: "Detak jantungmu saat tubuh benar-benar beristirahat, biasanya terukur saat tidur atau tepat setelah bangun. Angka yang stabil atau menurun perlahan dari waktu ke waktu umumnya tanda kebugaran jantung membaik." },
      { kata: "Skor tidur", arti: "Nilai 0 sampai 100 dari Garmin untuk kualitas tidur semalam, dihitung dari lama tidur dan tahap-tahapnya. Makin tinggi makin baik — ini penilaian Garmin, bukan vonis medis." },
      { kata: "Stres (skor Garmin)", arti: "Perkiraan ketegangan tubuh dari 0 sampai 100 yang dihitung Garmin dari pola detak jantungmu sepanjang hari. Skor ini mengukur beban tubuh, bukan perasaan — hari yang sibuk secara fisik pun bisa terbaca tinggi." },
      { kata: "Respirasi (napas)", arti: "Jumlah napasmu per menit, dicatat terpisah untuk saat tidur dan saat bangun. Perubahan yang besar dari kebiasaanmu bisa menjadi tanda tubuh sedang kurang fit." },
      { kata: "SpO2 (kadar oksigen darah)", arti: "Perkiraan persen oksigen yang dibawa darahmu, terukur saat tidur. Nilai yang jauh di bawah kebiasaanmu beberapa malam berturut-turut layak diperhatikan." },
      { kata: "Skor kesiapan", arti: "Nilai 0 sampai 100 yang merangkum seberapa siap tubuhmu beraktivitas hari ini, dihitung terbuka dari daya pulih semalam, detak istirahat, tidur, beban latihan, dan napas — semuanya dibanding kebiasaanmu sendiri. Ini hitungan pribadi aplikasi ini, bukan skor Garmin dan bukan penilaian medis." },
      { kata: "Radar kondisi tubuh", arti: "Pemantau harian yang menandai bila beberapa tanda tubuhmu — detak istirahat, daya pulih, napas, oksigen darah, dan titik terendah detak malam — bergeser bersama dari kebiasaanmu. Statusnya Tenang, Pantau, atau Waspada; ini penanda untuk memperhatikan, bukan diagnosis." },
    ],
  },
  {
    tema: "Tidur & kebiasaanmu",
    istilah: [
      { kata: "Hutang tidur", arti: "Perkiraan tidur yang kurang dan menumpuk dari malam-malam sebelumnya, yang berkurang perlahan setiap kamu tidur cukup. Ini hitungan perkiraan dari data tidurmu, jadi tampil juga sebagai rentang — bukan angka pasti." },
      { kata: "Kebiasaanmu (rentang normal)", arti: "Rentang angka yang biasa kamu alami, dihitung dari datamu sendiri selama 28 hari terakhir. Kata 'di atas kebiasaanmu' atau 'di bawah kebiasaanmu' selalu membandingkan dengan rentang ini, bukan dengan angka orang lain." },
      { kata: "Kalibrasi", arti: "Masa awal pengumpulan data sebelum aplikasi berani membandingkan angkamu dengan kebiasaanmu sendiri. Selama kalibrasi, kartu menulis 'masih mengumpulkan data' dan belum memberi penilaian." },
      { kata: "Deviasi", arti: "Seberapa jauh angka hari ini menyimpang dari kebiasaanmu sendiri. Kartu 'Deviasi dari kebiasaan Anda' merangkum beberapa tanda tubuh sekaligus untuk menunjukkan sisi apa yang hari ini tidak biasa." },
      { kata: "Penanda", arti: "Tanda kecil pada data yang menunjukkan ada hal yang perlu dilihat lebih dekat — misalnya data belum lengkap atau sebuah nilai menyimpang dari kebiasaanmu. Penanda adalah alasan untuk memeriksa, bukan kesimpulan." },
      { kata: "Penanda deviasi", arti: "Penanda yang menyala bila beberapa tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik beberapa hari berturut-turut. Bila tidak menyala, artinya tidak ada penyimpangan berarti yang terpantau hari ini." },
      { kata: "Suhu luar", arti: "Suhu udara di luar rumah pada malam hari, diambil dari data cuaca untuk wilayahmu dan dipakai sebagai perkiraan kasar keadaan malam itu. Ini suhu di luar rumah dari data cuaca — bukan suhu kamarmu yang terukur langsung." },
      { kata: "Jam kopi terakhir", arti: "Jam paling lambat yang disarankan untuk minum kopi terakhir pada hari itu, dihitung mundur dari target jam tidurmu. Lewat dari jam itu, kafein masih bisa memangkas tidurmu lebih dari satu jam walau kamu tidak merasa terganggu." },
      { kata: "Titik terendah detak malam", arti: "Jam saat detak jantungmu mencapai titik paling rendah selama tidur semalam. Bila titik ini bergeser jauh lebih larut dari biasanya beberapa malam berturut-turut, itu salah satu tanda tubuh yang dipantau radar kondisi tubuh." },
      { kata: "Titik tengah tidur", arti: "Jam yang berada tepat di tengah antara kamu mulai tidur dan bangun. Titik tengah yang stabil dari malam ke malam menandakan jadwal tidur yang teratur." },
      { kata: "Laju isi ulang", arti: "Seberapa cepat Body Battery-mu terisi selama tidur, dalam poin per jam tidur. Tidur yang memulihkan biasanya mengisi lebih cepat daripada tidur yang gelisah." },
      { kata: "Kandidat pulih", arti: "Saran otomatis untuk menandai catatan sakit atau cedera di Jurnalmu sebagai sudah pulih, muncul bila tanda tubuhmu dua hari berturut-turut sudah kembali seperti biasanya. Saran ini tidak menutup catatan apa pun tanpa keputusanmu." },
      { kata: "Pemicu luar biasa", arti: "Hari yang angkanya jauh menyimpang dari kebiasaanmu tanpa sebab yang jelas dari data — misalnya daya pulih anjlok padahal tidak ada olahraga berat. Hanya pada hari seperti ini aplikasi menanyakan konteks hidupmu, menggantikan isian harian." },
    ],
  },
  {
    tema: "Aktivitas & beban",
    istilah: [
      { kata: "Zona detak", arti: "Pembagian tingkat usaha jantung selama olahraga menjadi 5 tingkat: Zona 1 paling ringan (seperti pemanasan) sampai Zona 5 paling berat (usaha maksimal). Persentase zona menunjukkan seberapa lama detakmu berada di tiap tingkat selama aktivitas itu." },
      { kata: "Beban aktivitas", arti: "Skor seberapa berat satu sesi olahraga bagi tubuhmu, dihitung dari lamanya sesi dan detak jantung selama sesi itu. Makin besar angkanya, makin berat sesi tersebut." },
      { kata: "Beban latihan", arti: "Perbandingan beban latihanmu 7 hari terakhir terhadap 28 hari terakhir. Nilai sekitar 1,0 berarti seimbang; jauh di atas itu berarti ada lonjakan yang membuat tubuh rawan kelelahan." },
      { kata: "Beban di luar olahraga", arti: "Perkiraan beban tubuh dari kegiatan di luar sesi olahraga yang tercatat — misalnya pekerjaan fisik, banyak naik-turun tangga, atau hari yang sangat aktif. Diperkirakan dari pola detak dan baterai tubuhmu di luar jam olahraga." },
      { kata: "TRIMP", arti: "Ukuran beban latihan yang dihitung dari detak jantung selama sesi: makin lama dan makin tinggi detaknya, makin besar nilainya. Ukuran ini memungkinkan beban lari, tenis, dan olahraga lain dibandingkan dalam satu angka yang sama." },
      { kata: "Beban 7 hari", arti: "Rata-rata beban latihanmu selama 7 hari terakhir — gambaran kelelahan yang sedang menumpuk saat ini. Di rumus asalnya disebut ATL; di aplikasi ini tampil dengan nama awamnya." },
      { kata: "Kebugaran dasar", arti: "Rata-rata beban latihanmu selama 42 hari terakhir — gambaran kebugaran dasar yang sudah terbangun pelan-pelan. Di rumus asalnya disebut CTL; di aplikasi ini tampil dengan nama awamnya." },
      { kata: "Form (kesegaran)", arti: "Selisih kebugaran dasar 42 hari dikurangi beban 7 hari: positif berarti kamu segar, negatif berarti lelah sedang menumpuk. Kata yang tampil mengikuti tandanya — Segar, Seimbang, atau Lelah menumpuk." },
      { kata: "EF (efisiensi lari)", arti: "Seberapa banyak kecepatan yang kamu dapat untuk setiap detak jantung saat lari. EF yang naik perlahan pada rute dan alat yang sama biasanya tanda kebugaran lari membaik." },
      { kata: "Penurunan irama paruh kedua", arti: "Seberapa banyak irama lari menurun di paruh kedua sesi dibanding paruh pertama, untuk detak yang sama. Penurunan kecil berarti kecepatanmu terjaga sampai akhir; penurunan besar berarti kamu melambat di paruh kedua." },
      { kata: "Perkiraan Riegel", arti: "Perkiraan waktu tempuh lomba dari hasil larimu yang tercatat, memakai rumus Riegel yang umum dipakai pelari. Ini perkiraan rumus dari satu sesi — bukan janji hasil dan belum memperhitungkan cuaca atau rute lomba." },
      { kata: "Rencana adaptif", arti: "Susunan 7 hari ke depan yang disesuaikan dari pola hari olahragamu sendiri dan kesiapan hari ini: hari olahraga utama, hari ringan, dan hari istirahat. Rencana ini tampil untuk kamu buat manual di Garmin Connect." },
      { kata: "Outlier (nilai menyimpang jauh)", arti: "Satu bacaan yang jauh berbeda dari bacaan lain di sekitarnya, misalnya detak sesaat yang melonjak tidak wajar. Bacaan seperti ini ditandai supaya tidak ikut menggeser penilaian hari itu." },
    ],
  },
  {
    tema: "Cara membaca angka",
    istilah: [
      { kata: "Nilai tengah", arti: "Nilai yang berada tepat di tengah bila semua angka diurutkan dari yang terkecil ke terbesar (disebut juga median). Dipakai untuk ringkasan bulanan karena tidak mudah digeser oleh satu hari yang ekstrem." },
      { kata: "Rentang", arti: "Sebaran dari nilai terendah sampai tertinggi, misalnya hutang tidur yang 'berkisar 36–109 jam'. Rentang menunjukkan ketidakpastian hitungan: nilai sebenarnya berada di antara kedua ujungnya." },
      { kata: "Rata-rata", arti: "Hasil membagi jumlah semua nilai dengan banyaknya nilai itu. Berbeda dari nilai tengah, rata-rata bisa bergeser banyak karena satu hari yang sangat ekstrem." },
      { kata: "Kelengkapan data", arti: "Seberapa lengkap data satu hari tercatat, misalnya berapa jam jam tangan terpakai dan apakah data malam serta siang sudah final. Hari yang datanya belum lengkap ditandai 'sementara' dan angkanya masih bisa berubah." },
      { kata: "Peta pengaruh tidur", arti: "Tabel yang mengelompokkan malam-malammu menurut lama tidur, lalu menunjukkan detak istirahat dan daya pulih esok harinya untuk tiap kelompok. Dari tabel ini terlihat kelompok tidur mana yang paling berhubungan dengan pagi yang segar bagimu." },
    ],
  },
  {
    tema: "Data & sistem aplikasi",
    istilah: [
      { kata: "Sinkron", arti: "Proses mengambil data terbaru dari Garmin dan menyimpannya ke aplikasi ini. Pada salinan ini sinkron berjalan manual — data hanya berubah setelah sinkron dijalankan, tidak otomatis." },
      { kata: "Snapshot", arti: "Salinan data pada satu waktu tertentu yang dipakai aplikasi untuk tampil. Semua angka yang kamu lihat berasal dari snapshot terakhir yang lolos pemeriksaan." },
      { kata: "Gerbang", arti: "Pemeriksaan otomatis yang harus dilewati setiap hasil sinkron sebelum datanya boleh tampil. Bila gerbang gagal, data baru ditahan dan aplikasi tetap menampilkan data lama yang sudah terbukti baik." },
      { kata: "Diagnostik", arti: "Halaman pemeriksaan kesehatan sistem: kumpulan tes otomatis yang memastikan angka di aplikasi cocok dengan data sumbernya. Diagnostik di sini soal kesehatan aplikasinya, bukan kesehatan tubuhmu." },
      { kata: "Lapisan 3", arti: "Data riwayat jangka panjangmu — seluruh catatan sejak awal — yang dibuka hanya untuk pertanyaan tertentu seperti rekor sepanjang data atau perbandingan antarbulan. Pertanyaan harian biasa dijawab dari 14 hari terakhir dan ringkasan bulanan." },
      { kata: "Satuan baca mesin (token)", arti: "Satuan ukuran banyaknya teks yang dibaca mesin AI, kira-kira sebanding dengan potongan kata. Bahan bacaan chat dibatasi sekian token supaya jawaban AI tetap cepat dan fokus pada datamu." },
      { kata: "Firmware", arti: "Perangkat lunak di dalam jam Garminmu yang mengatur cara jam bekerja. Versinya bisa dilihat di menu About di jam, di bawah nama jam — catat di Pengaturan bila ingin versinya tampil di laporan." },
    ],
  },
];

export interface GlosariumView {
  kelompok: GlosariumKelompok[];
  jumlahIstilah: number;
  kataSemua: string[];
}

export function glosariumView(): GlosariumView {
  const kataSemua = GLOSARIUM.flatMap((k) => k.istilah.map((i) => i.kata));
  return { kelompok: GLOSARIUM, jumlahIstilah: kataSemua.length, kataSemua };
}

// ---------- Hotfix v1.0.1 (A1/A2/A4): branding, urutan dashboard, model Tren ----------
// Nama artefak & judul header aplikasi (salinan identik di klien;
// dibuktikan tes AG25). Pil "Garmin API" memakai kelas kapsul PERSIS
// brief v1.0.1.
export const ARTIFACT_TITLE = "Gayuh BioLab";

export const APP_HEADER_TITLE = "Gayuh Tri Personal Health Space";

export const APP_HEADER_PILL_TEXT = "Garmin API";

export const APP_HEADER_PILL_CLASS = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30";

// Urutan vertikal WAJIB halaman Dashboard (penataan UI/UX 2026-12-02):
// 3 lapis — Wawasan Hari Ini, Ringkasan Hari Ini, satu Grafik Utama;
// seksi berat pindah ke tab Tren & Aktivitas dan tab Lainnya.
export const DASHBOARD_SECTION_ORDER = [
  { id: "wawasan", label: "Wawasan Hari Ini" },
  { id: "ringkasanHariIni", label: "Ringkasan Hari Ini" },
  { id: "grafikUtama", label: "Grafik Utama (Langkah)" },
  { id: "trenAktivitas", label: "Tab Tren & Aktivitas (Insight, Grafik Tren, Tren Bulanan, Rincian, Aktivitas)" },
  { id: "lainnya", label: "Tab Lainnya (Rekor, Pengaturan, Diagnostik)" },
] as const;

// Model Grafik Tren (A4): HANYA dua rentang 7H & 14H (28H dihapus),
// default 14H; judul bagian dinamis mengikuti rentang aktif; setiap
// grafik menggambar SATU garis rata-rata jendela terpilih.
export const TREN_RANGE_OPTIONS = ["7H", "14H"] as const;

export type TrenRange = (typeof TREN_RANGE_OPTIONS)[number];

export const TREN_DEFAULT_RANGE: TrenRange = "14H";

export function trenSectionTitle(range: TrenRange): string {
  return range === "7H" ? "TREN 7 HARI" : "TREN 14 HARI";
}

export function trenWindow<T>(days: T[], range: TrenRange): T[] {
  return range === "7H" ? days.slice(-7) : days.slice(-14);
}

// Rata-rata jendela terpilih untuk garis referensi "Rata-rata" —
// DIHITUNG dari nilai non-null jendela itu saja; null bila jendela
// tidak punya satu pun nilai (garis tidak digambar).
export function trenAverage(values: (number | null | undefined)[]): number | null {
  const vals = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// ---------- Paket perbaikan 2026-12-02: statistik jendela Tren ----------
// Bug 2: footer statistik di bawah grafik Tren dulu teks pipeline tetap
// 14 hari, jadi mengganti saklar 7H/14H hanya mengubah grafik. Kini
// SELURUH statistik bagian Tren dihitung dari irisan hari yang sama
// dengan grafik (trenWindow) lewat view-model murni ini — grafik,
// garis rata-rata, dan semua angka footer berubah bersama. Salinan
// identik di klien; dibuktikan tes AG48.
export interface TrenStatsDayLike {
  steps?: number | null;
  sleepSeconds?: number | null;
  sleepScore?: number | null;
  hrvLastNightAvg?: number | null;
  restingHeartRate?: number | null;
  stressAvg?: number | null;
  bodyBatteryMax?: number | null;
}

export interface TrenStatsVM {
  jendelaHari: number;
  rataLangkah: number | null;
  totalLangkah: number | null;
  rataTidurJam: number | null;
  rataSkorTidur: number | null;
  rataHrv: number | null;
  rataRhr: number | null;
  rataStres: number | null;
  rataBbMaks: number | null;
  footerLangkah: string;
  footerTidur: string;
  footerHrv: string;
  footerRhr: string;
  footerStres: string;
  footerBb: string;
}

export function trenFmt1(v: number): string {
  return v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function trenFmt0(v: number): string {
  return Math.round(v).toLocaleString("id-ID");
}

export function trenStatsView(days: TrenStatsDayLike[]): TrenStatsVM {
  const n = (vals: (number | null | undefined)[]) => vals.filter((v) => v != null && Number.isFinite(v)).length;
  const langkahVals = days.map((d) => d.steps);
  const tidurJamVals = days.map((d) => (d.sleepSeconds != null ? d.sleepSeconds / 3600 : null));
  const skorVals = days.map((d) => d.sleepScore);
  const hrvVals = days.map((d) => d.hrvLastNightAvg);
  const rhrVals = days.map((d) => d.restingHeartRate);
  const stresVals = days.map((d) => d.stressAvg);
  const bbVals = days.map((d) => d.bodyBatteryMax);
  const rataLangkah = trenAverage(langkahVals);
  const totalLangkah = rataLangkah != null ? Math.round(rataLangkah * n(langkahVals)) : null;
  const rataTidurJam = trenAverage(tidurJamVals);
  const rataSkorTidur = trenAverage(skorVals);
  const rataHrv = trenAverage(hrvVals);
  const rataRhr = trenAverage(rhrVals);
  const rataStres = trenAverage(stresVals);
  const rataBbMaks = trenAverage(bbVals);
  const j = days.length;
  return {
    jendelaHari: j,
    rataLangkah, totalLangkah, rataTidurJam, rataSkorTidur, rataHrv, rataRhr, rataStres, rataBbMaks,
    footerLangkah: rataLangkah != null && totalLangkah != null
      ? `Rata-rata ${trenFmt0(rataLangkah)} langkah per hari dari ${n(langkahVals)} hari dengan data · total ${trenFmt0(totalLangkah)} dalam ${j} hari`
      : "—",
    footerTidur: rataTidurJam != null
      ? `Rata-rata tidur ${trenFmt1(rataTidurJam)} jam dari ${n(tidurJamVals)} hari dengan data${rataSkorTidur != null ? ` · skor ${trenFmt1(rataSkorTidur)}` : ""}`
      : "—",
    footerHrv: rataHrv != null ? `Rata-rata HRV ${trenFmt1(rataHrv)} ms dari ${n(hrvVals)} hari dengan data` : "—",
    footerRhr: rataRhr != null ? `Detak jantung istirahat rata-rata ${trenFmt1(rataRhr)} bpm dari ${n(rhrVals)} hari dengan data` : "—",
    footerStres: rataStres != null ? `Rata-rata stres ${trenFmt1(rataStres)} dari ${n(stresVals)} hari dengan data` : "—",
    footerBb: rataBbMaks != null ? `Body Battery tertinggi rata-rata ${trenFmt1(rataBbMaks)} dari ${n(bbVals)} hari dengan data` : "—",
  };
}

// ---------- Paket perbaikan 2026-12-02: kartu Tren Bulanan kanonis ----------
// Bug 1: perender lama membaca field rata-rata lama (avg*) yang tidak
// ada di blok kanonis monthlyAggregates, sehingga semua baris tampil
// "—" kecuali Langkah. View-model ini membaca field nilai tengah
// kanonis PERSIS (rhrMedian/hrvMedian/sleepMedian/sleepScoreMedian/
// stepsMedian/stressMedian) dan daysValid untuk judul; blok kanonis
// TIDAK punya Body Battery maks sehingga baris itu TIDAK ada di sini.
// Salinan identik di klien; dibuktikan tes AG47.
export interface MonthlyAggLike {
  month: string;
  daysValid?: number | null;
  daysWithData?: number | null;
  rhrMedian?: number | null;
  hrvMedian?: number | null;
  sleepMedian?: number | null;
  sleepScoreMedian?: number | null;
  stepsMedian?: number | null;
  stressMedian?: number | null;
}

export interface MonthlyTrendsVM {
  bulan: { month: string; labelBulan: string; hariTercatat: number | null; judul: string }[];
  baris: { label: string; unit: string; nilai: (string | null)[]; deltaTeks: string | null; deltaArah: "naik" | "turun" | "stabil" | null; lowerBetter: boolean }[];
  perubahanTeks: string | null;
}

export function monthlyLabelBulan(ym: string): string {
  const d = new Date(`${ym}-01T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

export function monthlyTrendsView(monthsIn: MonthlyAggLike[]): MonthlyTrendsVM {
  const months = [...monthsIn].sort((a, b) => a.month.localeCompare(b.month));
  const defs: { label: string; unit: string; get: (m: MonthlyAggLike) => number | null | undefined; format: (v: number) => string; lowerBetter: boolean }[] = [
    { label: "Detak jantung istirahat", unit: "bpm", get: (m) => m.rhrMedian, format: trenFmt1, lowerBetter: true },
    { label: "Variasi detak jantung (HRV)", unit: "ms", get: (m) => m.hrvMedian, format: trenFmt1, lowerBetter: false },
    { label: "Durasi Tidur", unit: "jam", get: (m) => m.sleepMedian, format: trenFmt1, lowerBetter: false },
    { label: "Skor Tidur", unit: "", get: (m) => m.sleepScoreMedian, format: trenFmt1, lowerBetter: false },
    { label: "Langkah / hari", unit: "", get: (m) => m.stepsMedian, format: trenFmt0, lowerBetter: false },
    { label: "Stres", unit: "", get: (m) => m.stressMedian, format: trenFmt1, lowerBetter: true },
  ];
  const bulan = months.map((m) => {
    const hari = m.daysValid ?? m.daysWithData ?? null;
    const labelBulan = monthlyLabelBulan(m.month);
    return { month: m.month, labelBulan, hariTercatat: hari, judul: `${labelBulan} · ${hari ?? "—"} hari tercatat` };
  });
  const first = months[0];
  const last = months[months.length - 1];
  const baris = defs.map((def) => {
    const nilai = months.map((m) => {
      const v = def.get(m);
      return v != null && Number.isFinite(v) ? def.format(v) : null;
    });
    let deltaTeks: string | null = null;
    let deltaArah: "naik" | "turun" | "stabil" | null = null;
    if (first && last && months.length > 1) {
      const fv = def.get(first);
      const lv = def.get(last);
      if (fv != null && lv != null) {
        const d = lv - fv;
        deltaArah = d === 0 ? "stabil" : d > 0 ? "naik" : "turun";
        deltaTeks = d === 0 ? "stabil" : `${deltaArah} ${def.format(Math.abs(d))}`;
      }
    }
    return { label: def.label, unit: def.unit, nilai, deltaTeks, deltaArah, lowerBetter: def.lowerBetter };
  });
  const perubahanTeks = first && last && months.length > 1
    ? `Perubahan ${monthlyLabelBulan(first.month)} → ${monthlyLabelBulan(last.month)}: ${baris.map((b) => `${b.label} ${b.deltaTeks ?? "stabil"}`).join(" · ")}`
    : null;
  return { bulan, baris, perubahanTeks };
}

// Blok kanonis yang sama terbit di dua tempat (blok utama
// monthlyAggregates & layers.monthlyAggregates — isinya identik).
// Salinan tersimpan lama dari blok utama kehilangan sleepScoreMedian
// (terbuang skema simpan lama); fungsi ini memakai blok utama sebagai
// dasar dan mengisi field yang kosong dari salinan layers bulan yang
// sama, agar render membaca blok kanonis secara utuh.
export function gabungMonthlyKanonis(atas: MonthlyAggLike[], lapis: MonthlyAggLike[]): MonthlyAggLike[] {
  const sumber = atas.length ? atas : lapis;
  return sumber.map((m) => {
    const l = lapis.find((x) => x.month === m.month);
    if (!l) return m;
    return {
      month: m.month,
      daysValid: m.daysValid ?? l.daysValid ?? null,
      daysWithData: m.daysWithData ?? l.daysWithData ?? null,
      rhrMedian: m.rhrMedian ?? l.rhrMedian ?? null,
      hrvMedian: m.hrvMedian ?? l.hrvMedian ?? null,
      sleepMedian: m.sleepMedian ?? l.sleepMedian ?? null,
      sleepScoreMedian: m.sleepScoreMedian ?? l.sleepScoreMedian ?? null,
      stepsMedian: m.stepsMedian ?? l.stepsMedian ?? null,
      stressMedian: m.stressMedian ?? l.stressMedian ?? null,
    };
  });
}

export type SyncDot = "emerald" | "amber" | "rose";

export const SYNC_DOT_CLASS: Record<SyncDot, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
};

export interface SyncStatusRowVM {
  dot: SyncDot;
  dotClass: string;
  text: string;
  collapsedByDefault: true;
}

// ---------- Paket status sinkron 2026-12-02: SATU SUMBER STATUS ----------
// Header dan baris gerbang Diagnostik membaca catatan gerbang tersimpan
// yang SAMA (syncGate: syncId, trigger, waktu selesai run) dan memakai
// pemformat yang SAMA persis (fmtSyncGateWaktu, Asia/Jakarta, awam).
// Salinan identik di klien; dibuktikan tes AG46.
// Atribusi pemicu (keputusan user 2026-12-03, lanjutan temuan inspeksi
// run susulan 01.21 WIB): asal run SELALU ditampilkan dengan kata awam
// dari field trigger catatan run — tidak lagi diklaim "manual" untuk
// semua run. syncTriggerLabel adalah pemetaan TUNGGAL trigger → kata
// awam, dipakai syncGateStatusView & syncHeaderStatusView (header +
// Diagnostik) dan daftar run Diagnostik. Salinan identik di klien;
// dibuktikan tes AG71.
export function syncTriggerLabel(trigger: string | null | undefined): string {
  if (trigger === "manual") return "manual — tombol Perbarui";
  if (trigger === "otomatis-susulan") return "otomatis — susulan pagi saat dibuka";
  if (trigger === "dibuka") return "otomatis — data basi saat dibuka";
  if (trigger === "otomatis") return "otomatis — terjadwal";
  return trigger ?? "belum tercatat";
}

// Pemicu yang berjalan OTOMATIS (bukan tindakan pengguna di tombol).
export function syncTriggerOtomatis(trigger: string | null | undefined): boolean {
  return trigger === "dibuka" || trigger === "otomatis-susulan" || trigger === "otomatis";
}

export interface SyncGateLike {
  status?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  ranAt?: string | null;
  finishedAt?: string | null;
  startedAt?: string | null;
}

// "Rabu 2 Desember 2026, 09.02 WIB" — hari panjang + tanggal + bulan
// panjang + tahun + jam Asia/Jakarta (pemisah jam "." sesuai id-ID).
export function fmtSyncGateWaktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}, ${get("hour")}.${get("minute")} WIB`;
}

export interface SyncGateStatusVM {
  ada: boolean;
  syncId: number | null;
  trigger: string | null;
  pemicuTeks: string;
  statusKata: "LULUS" | "LULUS DENGAN PERINGATAN" | "GAGAL" | null;
  waktuIso: string | null;
  waktuTeks: string | null;
  headerText: string;
  diagText: string;
  gagal: boolean;
}

export function syncGateStatusView(gate: SyncGateLike | null | undefined): SyncGateStatusVM {
  const waktuIso = gate?.finishedAt ?? gate?.ranAt ?? gate?.startedAt ?? null;
  if (!gate || (!gate.status && gate.syncId == null && !waktuIso)) {
    return {
      ada: false, syncId: null, trigger: null, pemicuTeks: syncTriggerLabel(null), statusKata: null,
      waktuIso: null, waktuTeks: null,
      headerText: "Sinkron manual terakhir: belum tercatat",
      diagText: "Gerbang sinkron terakhir: belum tercatat",
      gagal: false,
    };
  }
  const statusKata: SyncGateStatusVM["statusKata"] = gate.status === "blokir"
    ? "GAGAL"
    : gate.status === "lulus_dengan_peringatan" || gate.status === "peringatan"
      ? "LULUS DENGAN PERINGATAN"
      : "LULUS";
  const waktuTeks = waktuIso ? fmtSyncGateWaktu(waktuIso) : null;
  // Atribusi jujur: kata awam asal run dari field trigger catatan
  // gerbang. Run manual mempertahankan teks header persis yang lama;
  // run otomatis TIDAK lagi dilabeli manual — header menyebutnya
  // "Sinkron terakhir" + kata pemicunya.
  const pemicuTeks = syncTriggerLabel(gate.trigger ?? null);
  const otomatis = syncTriggerOtomatis(gate.trigger ?? null);
  return {
    ada: true,
    syncId: gate.syncId ?? null,
    trigger: gate.trigger ?? null,
    pemicuTeks,
    statusKata,
    waktuIso,
    waktuTeks,
    headerText: otomatis
      ? `Sinkron terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata} · ${pemicuTeks}`
      : `Sinkron manual terakhir: ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    diagText: `Gerbang sinkron terakhir: sinkron #${gate.syncId ?? "—"} · pemicu ${pemicuTeks} · ${waktuTeks ?? "waktu belum tercatat"} · ${statusKata}`,
    gagal: statusKata === "GAGAL",
  };
}

// Model baris status sync ringkas: bila catatan gerbang tersimpan ada,
// teks & titik berasal dari gerbang itu (lulus → emerald, lulus dengan
// peringatan → amber, gagal → rose); tanpa gerbang, jatuh ke teks lama
// dari waktu snapshot. TERLIPAT secara default.
export function syncStatusRowModel(input: {
  level: "hijau" | "kuning" | "merah" | "gagal";
  lastSyncAt: string | null;
  anyRunBerjalan: boolean;
  gate?: SyncGateLike | null;
}): SyncStatusRowVM {
  const gateView = syncGateStatusView(input.gate ?? null);
  if (gateView.ada) {
    const dot: SyncDot = input.anyRunBerjalan || gateView.statusKata === "LULUS DENGAN PERINGATAN"
      ? "amber"
      : gateView.gagal
        ? "rose"
        : "emerald";
    return { dot, dotClass: SYNC_DOT_CLASS[dot], text: gateView.headerText, collapsedByDefault: true };
  }
  const dot: SyncDot = input.level === "gagal" || input.level === "merah"
    ? "rose"
    : input.anyRunBerjalan || input.level === "kuning"
      ? "amber"
      : "emerald";
  return {
    dot,
    dotClass: SYNC_DOT_CLASS[dot],
    text: input.lastSyncAt ? `Sinkron manual terakhir: ${fmtSyncGateWaktu(input.lastSyncAt)}` : "Sinkron manual terakhir: belum tercatat",
    collapsedByDefault: true,
  };
}

// ---------- U-B4 + U-B5 (D124-G, persetujuan user 2026-12-02 23:26) ----------
// Indikator sinkron LANGSUNG dari status pipeline (sync_status.json —
// dibaca action getSyncStatus lewat jalur privileged yang sama) +
// ringkasan selesai yang MENETAP di header. syncHeaderStatusView adalah
// SATU view-model untuk header DAN Diagnostik (perluasan kunci AG46 —
// bukan cabang baru): selama run berjalan (status pipeline "berjalan"
// ATAU run Space berjalan) header menampilkan "Sedang sinkron…" + jam
// mulai + durasi berjalan dan tombol Perbarui nonaktif berlabel sama;
// sesudah run berakhir header menampilkan hasil akhir BERNAMA yang
// menetap sampai sinkron berikutnya — BERHASIL (emerald) / LULUS
// DENGAN PERINGATAN (amber) / GAGAL — TERBLOKIR (rose, + alasan
// tingkat atas dari status) — lengkap dengan jam selesai dan angka
// ringkas (hari baru/berubah) dari status. Bila berkas status tidak
// terbaca, jatuh PERSIS ke tampilan gerbang tersimpan lama
// (syncGateStatusView) — tidak ada perilaku yang hilang. Salinan
// identik di klien; dibuktikan tes AG67.
export interface SyncLiveLike {
  tersedia?: boolean;
  status?: string | null;
  gate?: string | null;
  syncId?: number | null;
  trigger?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  durationMs?: number | null;
  countsNew?: number | null;
  countsChanged?: number | null;
  alasan?: string | null;
}
