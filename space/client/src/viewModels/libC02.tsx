// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 2 dari 38; perilaku identik, hanya struktur berkas.
import type { Dash } from "./libC01";
import { fmtDateWithYear } from "../components/libC12";

// Gelombang 2 (D63-G..D66-G): blok wawasanAtAGlance pipeline
// (insight_engine.py) — wawasan berbahasa makna untuk strip "Wawasan
// Hari Ini". Urutan, tingkat, dan tampil adalah keputusan pipeline;
// klien TIDAK menghitung tingkat dan TIDAK mengurutkan ulang.
export type WawasanAtAGlance = NonNullable<Dash["wawasanAtAGlance"]>;

export type WawasanItem = WawasanAtAGlance["item"][number];

// Gelombang Cuaca + Kartu Harian (2026-12-02): blok kartuHarian
// pipeline (kartu_harian.py) — kartu "Hari ini sebaiknya bagaimana".
// Klien TIDAK menghitung ulang: teks, label sumber, dan angka kunci
// dirender apa adanya dari blok.
export type KartuHarian = NonNullable<Dash["kartuHarian"]>;

export type KartuHarianBaris = NonNullable<KartuHarian["pagi"]>[number];

// Tahap 2 W08 (D138-G, 2026-12-03): blok polaWawasan pipeline
// (pola_wawasan.py) — kartu pola terbukti di Dashboard lapisan 2.
// Klien TIDAK menghitung ulang: label, kalimat, dan semua angka
// dirender dari blok; pola ditahan tidak membawa klaim (hanya
// hitungannya). Blok absen → kartu tidak dirender sama sekali.
export type PolaWawasan = NonNullable<Dash["polaWawasan"]>;

export type PolaWawasanPola = PolaWawasan["pola"][number];

// SI-13 (D141-G, 2026-12-03): blok pitaHrv pipeline (pita_hrv.py) —
// kartu Pita HRV di Dashboard lapisan 2. Klien TIDAK menghitung
// ulang: semua angka & posisi dirender dari blok; statusData
// "belum cukup" → kartu tampil jujur tanpa angka; blok absen →
// kartu tidak dirender sama sekali.
export type PitaHrv = NonNullable<Dash["pitaHrv"]>;

// Bundel D142-G: blok hrMalam (SI-26) + kerataanMinggu (SI-27) —
// kartu Dashboard membaca dari sini; blok absen → kartu tidak
// dirender sama sekali.
export type HrMalam = NonNullable<Dash["hrMalam"]>;

export type KerataanMinggu = NonNullable<Dash["kerataanMinggu"]>;

// Program Blueprint v2.0 (2026-12-02): SEPULUH blok blueprint
// pipeline (SPEC_UI_BLUEPRINT_V2.md) — kesiapan, bebanLatihan,
// pelatihTidur, briefMalam, konteksHidup, kecerdasanLari,
// stresResiliensi, radarAnomali, healthspan, rencanaAdaptif. Klien
// TIDAK menghitung ulang: semua angka & teks dari blok, view-model
// murni hanya memilih field, memformat Indonesia, dan menerjemahkan
// kode blok ke kata awam SPEC (salinan identik di server; AG56–AG65).
export type Kesiapan = NonNullable<Dash["kesiapan"]>;

export type KesiapanKomponen = NonNullable<NonNullable<Kesiapan["komponen"]>["hrv"]>;

export type BebanLatihan = NonNullable<Dash["bebanLatihan"]>;

export type PelatihTidur = NonNullable<Dash["pelatihTidur"]>;

export type BriefMalam = NonNullable<Dash["briefMalam"]>;

export type KonteksHidup = NonNullable<Dash["konteksHidup"]>;

export type KecerdasanLari = NonNullable<Dash["kecerdasanLari"]>;

export type KecerdasanLariSesi = NonNullable<KecerdasanLari["sesiLari"]>[number];

export type StresResiliensi = NonNullable<Dash["stresResiliensi"]>;

export type Healthspan = NonNullable<Dash["healthspan"]>;

export type RencanaAdaptif = NonNullable<Dash["rencanaAdaptif"]>;

export type RadarAnomali = NonNullable<Dash["radarAnomali"]>;

// ---------- Bahasa awam (mandat user 2026-12-02) ----------
// Parafrase TAMPILAN atas teks bebas pipeline: angka & makna TIDAK
// berubah, hanya istilahnya diganti padanan yang mudah dipahami
// ("saldo model peluruhan" → hutang tidur yang menumpuk dan berkurang
// perlahan; "(z 1,29)" dibuang karena kalimatnya sudah menyatakan
// posisinya; "SD" → sebaran; "median 28 hari" → kebiasaan 28 hari
// terakhir; "ACWR" → perbandingan beban latihan; "Resting HR" →
// detak jantung istirahat — termasuk label Rekor "Resting HR
// terendah/tertinggi" → "Detak jantung istirahat terendah/tertinggi").
// Label kuadran Physical Strain yang TERKUNCI (Primed, Mechanical
// Fatigue, Neural Drag, Redline) TIDAK diganti namanya; bila muncul
// di teks bebas, disisipi padanan awam dalam kurung tepat di
// sebelahnya. Salinan identik di server; perilaku atas teks wawasan
// dibuktikan tes AG39. Teks TERKUNCI (label F01, label verbatim F04,
// label skenario) TIDAK melewati fungsi ini.
export function bahasaAwamTeks(teks: string | null | undefined): string | null {
  if (teks == null) return null;
  let t = teks;
  const ganti: [string, string][] = [
    ["Keteraturan dihitung sebagai simpangan baku jam tidur dari malam yang tercatat; data jam mulai/bangun tidur hanya tersedia untuk sebagian malam (lihat nValid). Ini proksi keteraturan, bukan indeks SRI.",
      "Keteraturan ini dihitung dari seberapa jauh jam tidurmu meleset dari jam biasanya, berdasarkan malam yang tercatat; jam mulai dan bangun tidur hanya tercatat untuk sebagian malam. Ini perkiraan keteraturan, bukan skor resmi."],
    ["Saldo model peluruhan saat ini", "Hutang tidur yang menumpuk dan berkurang perlahan saat ini"],
    ["saldo model menjadi", "hutang itu menjadi"],
    ["Saldo model menjadi", "Hutang itu menjadi"],
    ["saldo model", "hutang tidur yang menumpuk"],
    ["Saldo model", "Hutang tidur yang menumpuk"],
    ["model peluruhan", "hitungan hutang tidur yang berkurang perlahan"],
    ["Hutang meluruh perlahan (paruh waktu sesuai config)", "Hutang ini berkurang perlahan"],
    ["surplus tidur", "kelebihan tidur"],
    ["tidak melunasi seluruhnya", "tidak melunasinya sekaligus"],
    ["(prinsip 3 lapis), ", ""],
    ["skor prediksi", "ramalan"],
    ["deviasi dari kebiasaan personal Anda", "perbedaan dari kebiasaanmu"],
    ["menunjukkan deviasi", "menunjukkan perbedaan"],
    ["simpangan baku", "sebaran"],
    ["kebiasaan kronismu", "kebiasaan 4 minggu terakhirmu"],
    ["kebiasaan kronis", "kebiasaan 4 minggu terakhir"],
    ["beban akut", "beban minggu ini"],
    ["pemulihan sarafmu", "pemulihan tubuhmu"],
    ["pemulihan saraf", "pemulihan tubuh"],
    ["Resting HR", "Detak jantung istirahat"],
    ["ACWR", "perbandingan beban latihan"],
    ["Mechanical Fatigue", "Mechanical Fatigue (otot lelah karena beban berat, pemulihan masih baik)"],
    ["Neural Drag", "Neural Drag (pemulihan tertinggal meski beban ringan)"],
    ["Redline", "Redline (beban berat dan pemulihan rendah — perlu istirahat)"],
    ["Primed", "Primed (tubuh segar, siap beraktivitas)"],
    ["nValid", "jumlah malam yang tercatat"],
  ];
  for (const [dari, ke] of ganti) t = t.split(dari).join(ke);
  // "(z 1,29)" / "(z +5,16)": posisi relatifnya sudah dinyatakan
  // kalimat di sekitarnya ("di atas rentang normal personalmu").
  t = t.replace(/\s*\(\s*z\s*[+-]?[\d.,]+\s*\)/gi, "");
  // "SD 36,5 menit" → "sebaran 36,5 menit"; "median 28 hari" →
  // "kebiasaan 28 hari terakhir"; "dari 14 malam tercatat" →
  // "dari 14 malam yang tercatat".
  t = t.replace(/\bSD\s+(?=[\d])/g, "sebaran ");
  t = t.replace(/dibanding median 28 hari personalmu/g, "dibanding kebiasaan 28 hari terakhirmu");
  t = t.replace(/median 28 hari personalmu/g, "kebiasaan 28 hari terakhirmu");
  t = t.replace(/median 28 hari/g, "kebiasaan 28 hari terakhir");
  t = t.replace(/dari (\d+) malam tercatat/g, "dari $1 malam yang tercatat");
  t = t.replace(/dari (\d+) hari tercatat/g, "dari $1 hari yang tercatat");
  // Penataan UI/UX: tanggal mentah "2026-12-01" di teks bebas tampil
  // sebagai "1 Des 2026" (format tampilan saja; angka tidak berubah).
  t = t.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (m) => fmtDateWithYear(m));
  return t;
}

export function fmtAngkaAwam(v: number): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function angkaKunciNum(ak: Record<string, unknown>, key: string): number | null {
  const v = ak[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

// Dasar data awam: field `dasar` pipeline adalah jalur blok teknis
// (mis. "fiturGelombang1.f05PanelMingguan.stres") — TIDAK pernah
// ditampilkan mentah; dipetakan ke kalimat sumber yang mudah
// dipahami. Pemetaan hanya membaca nama blok pada field yang ada.
export function wawasanDasarAwam(dasar: string | null | undefined): string | null {
  if (!dasar) return null;
  if (dasar.includes("f02KeteraturanTidur")) return "Berdasarkan jam tidur dan bangunmu yang tercatat selama 28 hari terakhir";
  if (dasar.includes("f03HutangTidurPeluruhan") && dasar.includes("tidurJam")) return "Berdasarkan hutang tidurmu yang menumpuk dan rata-rata tidur 7 hari terakhir";
  if (dasar.includes("f03HutangTidurPeluruhan")) return "Berdasarkan hutang tidurmu yang menumpuk dari malam ke malam";
  if (dasar.includes("f05PanelMingguan.stres")) return "Berdasarkan rata-rata beban tubuh 7 hari terakhir dibanding 7 hari sebelumnya";
  if (dasar.includes("f05PanelMingguan")) return "Berdasarkan rata-rata datamu 7 hari terakhir";
  if (dasar.includes("hrv")) return "Berdasarkan kebiasaan variasi detak jantungmu selama 28 hari terakhir";
  if (dasar.includes("f01Deviasi")) return "Berdasarkan kebiasaan harianmu selama 28 hari terakhir";
  return "Berdasarkan data Garminmu yang tercatat";
}

// Sorotan kartu wawasan (mandat ramping 2026-12-02): angka kunci
// sebagai elemen visual menonjol + SATU baris ringkas pendek yang
// UTUH (dibangun dari angkaKunci — tidak pernah memotong ringkasan
// di tengah kalimat/angka). Semua angka dari angkaKunci pipeline.
export interface WawasanSorotan { nilai: string | null; label: string | null; tambahan: string | null; ringkas: string }

export function wawasanSorotan(item: WawasanItem): WawasanSorotan {
  const ak = item.angkaKunci ?? {};
  const jam = (v: number) => `${fmtAngkaAwam(v)} jam`;
  if (item.kategori === "tidur") {
    const rata = angkaKunciNum(ak, "rataTidur7HariJam");
    const keb = angkaKunciNum(ak, "kebutuhanJam");
    const kurang = angkaKunciNum(ak, "kurangPerMalamJam");
    const n = angkaKunciNum(ak, "n");
    return {
      nilai: rata != null ? jam(rata) : null,
      label: "rata-rata tidur per malam minggu ini",
      tambahan: keb != null ? `Kebutuhanmu ${jam(keb)} per malam` : null,
      ringkas: kurang != null
        ? `Kurang ${jam(kurang)} per malam dari kebutuhanmu${n != null ? ` — dari ${fmtAngkaAwam(n)} malam yang tercatat` : ""}.`
        : "Tidurmu minggu ini dibanding kebutuhan tidurmu.",
    };
  }
  if (item.kategori === "skenario") {
    const saldo = angkaKunciNum(ak, "saldoSekarangJam");
    const a = angkaKunciNum(ak, "skenarioKebutuhanJam");
    const b = angkaKunciNum(ak, "skenarioPolaTerakhirJam");
    const asumA = angkaKunciNum(ak, "asumsiKebutuhanJam");
    return {
      nilai: saldo != null ? jam(saldo) : null,
      label: "hutang tidurmu saat ini",
      tambahan: a != null && b != null
        ? `${jam(a)} bila tidur ${jam(asumA ?? 8)} tiap malam · ${jam(b)} bila pola sekarang berlanjut`
        : null,
      ringkas: "Dua kemungkinan hutang tidurmu 7 hari ke depan, tergantung pola tidurmu.",
    };
  }
  if (item.kategori === "pemulihan") {
    const hrv = angkaKunciNum(ak, "hrvMs");
    const bb = angkaKunciNum(ak, "bodyBatteryTerakhir");
    const tidur = angkaKunciNum(ak, "tidurSemalamJam");
    const rentang = Array.isArray(ak["rentangNormal"]) ? ak["rentangNormal"] : null;
    const r0 = rentang && typeof rentang[0] === "number" ? rentang[0] : null;
    const r1 = rentang && typeof rentang[1] === "number" ? rentang[1] : null;
    return {
      nilai: hrv != null ? `${fmtAngkaAwam(hrv)} ms` : null,
      label: "variasi detak jantung (HRV) semalam",
      tambahan: bb != null && tidur != null ? `Baterai tubuh terakhir ${fmtAngkaAwam(bb)} · tidur semalam ${jam(tidur)}` : null,
      ringkas: r0 != null && r1 != null
        ? `Di atas kebiasaanmu (${fmtAngkaAwam(r0)}–${fmtAngkaAwam(r1)} ms), tapi baterai dan tidurmu tertinggal.`
        : "Pemulihan semalam dibanding kebiasaanmu, dibaca bersama baterai dan tidurmu.",
    };
  }
  if (item.kategori === "stres") {
    const r7 = angkaKunciNum(ak, "rataRata7Hari");
    const r7s = angkaKunciNum(ak, "rataRata7HariSebelumnya");
    const sel = angkaKunciNum(ak, "selisih");
    return {
      nilai: r7 != null ? fmtAngkaAwam(r7) : null,
      label: "rata-rata beban tubuh minggu ini",
      tambahan: r7s != null ? `Minggu sebelumnya ${fmtAngkaAwam(r7s)}` : null,
      ringkas: sel != null && r7s != null
        ? sel > 0
          ? `Naik ${fmtAngkaAwam(sel)} dibanding minggu sebelumnya.`
          : sel < 0
            ? `Turun ${fmtAngkaAwam(Math.abs(sel))} dibanding minggu sebelumnya.`
            : `Sama seperti minggu sebelumnya.`
        : "Beban tubuh minggu ini dibanding minggu sebelumnya.",
    };
  }
  if (item.kategori === "keteraturan") {
    const sd = angkaKunciNum(ak, "sdTitikTengahMenit");
    const tren = angkaKunciNum(ak, "trenSdMenit");
    const n = angkaKunciNum(ak, "nValid");
    return {
      nilai: sd != null ? `${fmtAngkaAwam(sd)} menit` : null,
      label: "sebaran jam tengah tidurmu dari jam biasanya",
      tambahan: n != null ? `Dari ${fmtAngkaAwam(n)} malam yang tercatat` : null,
      ringkas: tren != null
        ? tren < 0
          ? `Sebarannya menyempit ${fmtAngkaAwam(Math.abs(tren))} menit — jadwalmu makin teratur.`
          : tren > 0
            ? `Sebarannya melebar ${fmtAngkaAwam(tren)} menit dibanding sebelumnya.`
            : "Sebarannya sama seperti sebelumnya."
        : "Seberapa teratur jam tidurmu dibanding sebelumnya.",
    };
  }
  if (item.kategori === "deviasi") {
    const jb = angkaKunciNum(ak, "jumlahSinyalBuruk");
    const js = angkaKunciNum(ak, "jumlahSinyal");
    return {
      nilai: null, label: null, tambahan: null,
      ringkas: jb != null && js != null
        ? `${fmtAngkaAwam(jb)} dari ${fmtAngkaAwam(js)} tanda tubuh menyimpang dari kebiasaanmu hari ini.`
        : "Tanda tubuhmu dibanding kebiasaanmu hari ini.",
    };
  }
  // Kategori lain: kalimat pertama ringkasan (sudah bahasa awam)
  // hanya bila UTUH dan pendek — tidak pernah dipotong paksa.
  const bersih = bahasaAwamTeks(item.ringkasan) ?? item.ringkasan;
  const kalimatPertama = bersih.split(". ")[0] ?? bersih;
  const utuh = kalimatPertama.endsWith(".") ? kalimatPertama : `${kalimatPertama}.`;
  return { nilai: null, label: null, tambahan: null, ringkas: utuh.length <= 95 ? utuh : "" };
}

// ---------- Gelombang 2: model strip "Wawasan Hari Ini" ----------
// Fungsi MURNI pemetaan item pipeline → data render kartu; salinan
// identik di server, dibuktikan tes AG39. Tingkat TIDAK dihitung di
// sini — teks chip & warna hanya memetakan nilai tingkat FINAL dari
// pipeline ke satu bahasa warna tingkat (SPEC_UI_GELOMBANG2 Bagian
// 1.3): baik = teks lime, perhatian = teks amber + aksen kiri amber,
// prioritas = teks rose + aksen kiri rose + judul ditebalkan. Warna
// tidak pernah menjadi satu-satunya pembawa makna (teks chip selalu
// tampil sebagai kata). Tampilan ramping (mandat user 2026-12-02):
// ringkasan & saran tampil dalam bahasa awam (bahasaAwamTeks) dan
// kartu membawa ringkasPendek + sorotan angka kunci; detail penuh
// (ringkasan utuh, saran, dasar awam) dibuka lewat expander kartu.
export interface WawasanCardVM {
  id: string;
  judul: string;
  ringkasan: string;
  saran: string | null;
  chipText: string;
  chipClass: string;
  aksenVar: string | null;
  labelChip: string | null;
  bingkaiPutus: boolean;
  judulTebal: boolean;
  ringkasPendek: string;
  sorotanNilai: string | null;
  sorotanLabel: string | null;
  sorotanTambahan: string | null;
  dasarAwam: string | null;
  konteksRentang: string | null;
}

export function wawasanKonteksRentang(item: WawasanItem): string | null {
  if (item.kategori !== "skenario") return null;
  const r = (item.angkaKunci as Record<string, unknown>)["rentangHutangJam"];
  if (!r || typeof r !== "object") return null;
  const bawah = (r as Record<string, unknown>)["bawahJam"];
  const atas = (r as Record<string, unknown>)["atasJam"];
  if (typeof bawah !== "number" || typeof atas !== "number") return null;
  return `sebagai gambaran, perkiraan hutang saat ini berkisar ${Math.round(bawah)}–${Math.round(atas)} jam`;
}

export function wawasanCardView(item: WawasanItem): WawasanCardVM {
  const meta = item.tingkat === "prioritas"
    ? { chipText: "Prioritas", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]", aksenVar: "var(--rose)" as string | null }
    : item.tingkat === "perhatian"
      ? { chipText: "Perlu perhatian", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--amber)] ring-1 ring-[var(--border)]", aksenVar: "var(--amber)" as string | null }
      : item.tingkat === "sedang dipantau"
        ? { chipText: "Sedang dipantau", chipClass: "bg-amber-100 font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-900", aksenVar: null as string | null }
        : { chipText: "Baik", chipClass: "bg-[var(--surface2)] font-semibold text-[var(--lime)] ring-1 ring-[var(--border)]", aksenVar: null as string | null };
  const sorotan = wawasanSorotan(item);
  return {
    id: item.id,
    judul: item.judul,
    ringkasan: bahasaAwamTeks(item.ringkasan) ?? item.ringkasan,
    saran: bahasaAwamTeks(item.saran ?? null),
    chipText: meta.chipText,
    chipClass: meta.chipClass,
    aksenVar: meta.aksenVar,
    labelChip: item.kategori === "skenario" ? (item.label ?? null) : null,
    bingkaiPutus: item.kategori === "skenario",
    judulTebal: item.tingkat === "prioritas",
    ringkasPendek: sorotan.ringkas,
    sorotanNilai: sorotan.nilai,
    sorotanLabel: sorotan.label,
    sorotanTambahan: sorotan.tambahan,
    dasarAwam: wawasanDasarAwam(item.dasar),
    konteksRentang: wawasanKonteksRentang(item),
  };
}

// Item yang dirender strip: HANYA tampil=true, urutan PERSIS urutan
// pipeline (tidak diurutkan ulang, item tampil=false tidak pernah
// dipromosikan). Blok null/kosong → daftar kosong → strip tidak
// dirender sama sekali.
// PENGHAPUSAN TAMPILAN (keputusan user 2026-12-02 23:03): item
// kategori "skenario" — kartu saldo/proyeksi hutang tidur 7 hari KE
// DEPAN — TIDAK PERNAH dirender lagi walau tampil=true dari pipeline.
// Ini penyaringan tampilan saja: blok & itemnya tetap tersimpan apa
// adanya, dan kartu rentang hutang tidur HISTORIS (F03, Gelombang 4)
// serta baris Pelatih Tidur TIDAK ikut disaring. Dikunci tes AG66.
export function wawasanStripView(block: WawasanAtAGlance | null | undefined): WawasanCardVM[] {
  if (!block) return [];
  return block.item.filter((it) => it.tampil && it.kategori !== "skenario").map(wawasanCardView);
}

// ---------- Gelombang Cuaca + Kartu Harian (2026-12-02): kartu harian ----------
// Salinan identik view-model di server (actions.ts — di sana
// dibuktikan tes AG51–AG54). Aturan keras: jumlah baris pagi yang
// dirender == jumlah blok.pagi dan TIDAK PERNAH > 3 (maksPagi blok,
// plafon keras 3); pagiKosong=true → nol baris pagi + alasanPagiKosong
// apa adanya; label sumber diteruskan kata per kata dari blok (hanya
// dua nilai sah: "dari datamu" / "berlaku umum dari literatur");
// konteksCuaca dibaca statusnya dari blok — "konteks-literatur" teks
// cuaca hanya di expander, "pola-personal" teks pola menjadi baris
// berlabel "dari datamu".
export const KARTU_LABEL_DARI_DATAMU = "dari datamu";

export const KARTU_LABEL_LITERATUR = "berlaku umum dari literatur";

export interface KartuSorotanVM { nilai: string; label: string }

export interface KartuBarisVM {
  id: string;
  teks: string;
  labelSumber: string;
  sorotan: KartuSorotanVM[];
  alasan: string | null;
}

export interface KartuHarianVM {
  tampil: boolean;
  judul: string | null;
  pagiKosong: boolean;
  alasanPagiKosong: string | null;
  pagi: KartuBarisVM[];
  sore: {
    teks: string;
    labelSumber: string | null;
    targetTidurJam: string | null;
    jamKopiTerakhir: string | null;
    alasan: string | null;
  } | null;
  ditekanTeks: string[];
  cuaca: {
    status: string | null;
    teks: string | null;
    labelSumber: string | null;
    atribusi: string | null;
    polaBaris: KartuBarisVM[];
    polaSebagaiBaris: boolean;
  } | null;
  catatan: string | null;
}
