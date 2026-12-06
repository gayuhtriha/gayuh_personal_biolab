// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 7 dari 27; perilaku identik, hanya struktur berkas.
import { radarAnomaliShape } from "./leaf";
import { kecerdasanLariSesiShape } from "./leaf";
import { kecerdasanLariShape } from "./leaf";
import { stresResiliensiShape } from "./leaf";
import { healthspanShape } from "./leaf";
import { rencanaAdaptifShape } from "./leaf";
import { z } from "@hatch/space-sdk";






import { activityDetailShape } from "./libS02";
import type { FiturGelombang1 } from "./libS04";

import type { PitaHrv, PolaWawasan, PolaWawasanPola } from "./libS05";

import { fmtAcwrId, fmtDesimal1Id, fmtTanggalId } from "./libS11";



export type RadarAnomali = z.infer<typeof radarAnomaliShape>;







export type KecerdasanLariSesi = z.infer<typeof kecerdasanLariSesiShape>;



export type KecerdasanLari = z.infer<typeof kecerdasanLariShape>;





export type StresResiliensi = z.infer<typeof stresResiliensiShape>;





export type Healthspan = z.infer<typeof healthspanShape>;





export type RencanaAdaptif = z.infer<typeof rencanaAdaptifShape>;



// Label keyakinan pipeline → kata awam (pola labelKeyakinanTeks
// healthspan: kode blok tidak pernah tampil mentah ke user).
export function labelKeyakinanAwam(kode: string | null | undefined): string | null {
  if (!kode) return null;
  if (kode === "pola") return "Pola yang cukup kuat";
  if (kode === "indikasi_awal") return "Indikasi awal — data masih sedikit";
  if (kode === "data_belum_cukup") return "Data belum cukup";
  return kode;
}

// Teks tampil dari record terbuka (pola kartuEntriTeks): field
// tekstual pertama yang terisi, apa adanya.
export function teksDariRecord(e: Record<string, unknown> | null | undefined): string | null {
  if (!e) return null;
  for (const k of ["teks", "saran", "label", "alasan", "judul", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}

// ---------- Tahap 2 W08 (D138-G): view-model kartu Pola Wawasan ----------
// Kartu ramping Dashboard lapisan 2 (salinan identik di klien;
// dibuktikan tes AG74). Jangkar kartu adalah pola W08 sesuai
// keputusan user: judul + satu baris ringkas yang ditetapkan user +
// angka kunci (kekuatan W08) menonjol; rincian (rentang keyakinan,
// pFdr, daftar pola terbit lain, hitungan pola ditahan, catatan
// kejujuran) di expander. SEMUA angka dari blok — view-model hanya
// memformat Indonesia (rho dua desimal bertanda −/+, pFdr tiga
// desimal) dan memilih field. Blok absen ATAU W08 tidak lagi terbit
// di blok → tampil=false → kartu TIDAK dirender sama sekali (tanpa
// angka/tombol palsu), pola preseden kartu Laporan PDF.
export const POLA_WAWASAN_JUDUL_W08 = "Stres puncak & tidur malam sesudahnya";

export const POLA_WAWASAN_RINGKAS_W08_NEG = "Di hari-hari stresmu memuncak, tidur malam sesudahnya cenderung lebih pendek — pola ini berulang di datamu sendiri.";

export const POLA_WAWASAN_LABEL_SUMBER = "terbukti di datamu sendiri";

export const POLA_WAWASAN_CATATAN_KEJUJURAN = "Pola-pola ini adalah pola yang berulang di datamu sendiri — bukan bukti sebab-akibat dan bukan penilaian medis. Khusus untuk hubungan stres puncak & tidur ini, satu uji lain dengan cara berbeda (membandingkan hari-hari stres tinggi dengan hari-hari stres rendah) belum lolos gerbang bukti; bacalah pola ini sebagai petunjuk yang cukup kuat untuk diperhatikan, bukan kepastian.";

export function fmtRhoTanda(v: number): string {
  const abs = Math.abs(v).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v < 0) return `−${abs}`;
  if (v > 0) return `+${abs}`;
  return abs;
}

export function fmtPFdrTeks(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  if (v < 0.0005) return "di bawah 0,001";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

export function fmtRentangKepercayaan(sk95: number[] | null | undefined): string | null {
  const lo = sk95?.[0];
  const hi = sk95?.[1];
  if (lo == null || hi == null || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  return `[${fmtRhoTanda(lo)} s.d. ${fmtRhoTanda(hi)}]`;
}

export interface PolaWawasanPolaVM {
  id: string;
  labelTampil: string;
  kalimat: string | null;
  kekuatanTeks: string | null;
  rentangTeks: string | null;
  pasanganTeks: string | null;
  pFdrTeks: string | null;
  asal: string | null;
}

export interface PolaWawasanVM {
  tampil: boolean;
  judul: string;
  ringkas: string | null;
  angkaKunciTeks: string | null;
  angkaKunciSub: string | null;
  labelSumber: string;
  w08: PolaWawasanPolaVM | null;
  polaLain: PolaWawasanPolaVM[];
  hitunganTeks: string | null;
  catatanKejujuran: string;
}

export function polaWawasanPolaVM(p: PolaWawasanPola): PolaWawasanPolaVM {
  return {
    id: p.id,
    labelTampil: (p.label ?? p.id).replace(/\s*->\s*/g, " → "),
    kalimat: p.kalimat ?? null,
    kekuatanTeks: p.kekuatan != null && Number.isFinite(p.kekuatan) ? fmtRhoTanda(p.kekuatan) : null,
    rentangTeks: fmtRentangKepercayaan(p.sk95),
    pasanganTeks: p.jumlahPasangan != null ? `dari ${p.jumlahPasangan} pasangan hari` : null,
    pFdrTeks: fmtPFdrTeks(p.pFdr),
    asal: p.asal ?? null,
  };
}

export function polaWawasanView(block: PolaWawasan | null | undefined): PolaWawasanVM {
  const kosong: PolaWawasanVM = {
    tampil: false, judul: POLA_WAWASAN_JUDUL_W08, ringkas: null,
    angkaKunciTeks: null, angkaKunciSub: null,
    labelSumber: POLA_WAWASAN_LABEL_SUMBER,
    w08: null, polaLain: [], hitunganTeks: null,
    catatanKejujuran: POLA_WAWASAN_CATATAN_KEJUJURAN,
  };
  if (!block) return kosong;
  const w08Mentah = (block.pola ?? []).find((p) => p.id === "W08");
  if (!w08Mentah || w08Mentah.kekuatan == null || !Number.isFinite(w08Mentah.kekuatan)) return kosong;
  const w08 = polaWawasanPolaVM(w08Mentah);
  const polaLain = (block.pola ?? []).filter((p) => p.id !== "W08").map(polaWawasanPolaVM);
  // Baris ringkas yang ditetapkan user berlaku untuk arah W08 saat
  // ini (kekuatan negatif: stres puncak ↑ → tidur sesudahnya lebih
  // pendek). Bila suatu hari tanda kekuatan berbalik, kalimat blok
  // (yang arahnya diturunkan pipeline dari tanda rho) yang dipakai —
  // baris ringkas tidak pernah menyatakan arah yang berlawanan data.
  const ringkas = w08Mentah.kekuatan < 0 ? POLA_WAWASAN_RINGKAS_W08_NEG : (w08Mentah.kalimat ?? POLA_WAWASAN_RINGKAS_W08_NEG);
  const hitunganTeks = block.jumlahDiuji != null && block.jumlahTerbit != null && block.jumlahDitahan != null
    ? `Dari ${block.jumlahDiuji} pola yang diuji pada datamu, ${block.jumlahTerbit} lolos gerbang bukti dan tampil di kartu ini; ${block.jumlahDitahan} lainnya belum lolos — klaimnya tidak ditampilkan.`
    : null;
  return {
    tampil: true,
    judul: POLA_WAWASAN_JUDUL_W08,
    ringkas,
    angkaKunciTeks: w08.kekuatanTeks,
    angkaKunciSub: w08Mentah.jumlahPasangan != null ? `dari ${w08Mentah.jumlahPasangan} malam` : null,
    labelSumber: POLA_WAWASAN_LABEL_SUMBER,
    w08,
    polaLain,
    hitunganTeks,
    catatanKejujuran: POLA_WAWASAN_CATATAN_KEJUJURAN,
  };
}

// ---------- SI-13 (D141-G): view-model kartu Pita HRV ----------
// Kartu ramping Dashboard lapisan 2 (salinan identik di klien;
// dibuktikan tes AG75). Judul + satu baris ringkas (posisi saat
// ini) + angka kunci menonjol (nilai gulir 7 malam vs pita
// pribadi); rincian di expander. SEMUA angka dari blok — view-model
// hanya memformat Indonesia. statusData "belum cukup" → kartu
// tampil jujur TANPA angka (alasan blok apa adanya); blok absen →
// tampil=false → kartu TIDAK dirender sama sekali.
export const PITA_HRV_JUDUL = "Pita HRV pribadimu";

export const PITA_HRV_CATATAN_KEJUJURAN = "Nilai HRV satu malam tidak ditafsirkan sendirian — yang dibaca adalah rata-rata 7 malam terhadap pita ini. Pita ini memakai konvensi literatur untuk memantau diri sendiri (cara Plews/Buchheit), bukan diagnosis medis. Kartu ini hanya untuk membaca kecenderunganmu; ia tidak mengubah skor Kesiapanmu.";

export const LONJAKAN_LABEL_PERSIS = "jauh lebih panjang dari biasanya bulan ini";

export function fmtLn3Id(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return v.toLocaleString("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

export interface PitaHrvVM {
  tampil: boolean;
  belumCukup: boolean;
  judul: string;
  posisiTeks: string | null;
  ringkas: string | null;
  gulirTeks: string | null;
  gulirSub: string | null;
  pitaTeks: string | null;
  lnTeks: string | null;
  cvTeks: string | null;
  labelBlok: string | null;
  alasan: string | null;
  catatanBlok: string | null;
  jendelaTeks: string | null;
  baselineTeks: string | null;
  catatanKejujuran: string;
}

export function pitaHrvView(block: PitaHrv | null | undefined): PitaHrvVM {
  const kosong: PitaHrvVM = {
    tampil: false, belumCukup: false, judul: PITA_HRV_JUDUL,
    posisiTeks: null, ringkas: null, gulirTeks: null, gulirSub: null,
    pitaTeks: null, lnTeks: null, cvTeks: null, labelBlok: null,
    alasan: null, catatanBlok: null, jendelaTeks: null, baselineTeks: null,
    catatanKejujuran: PITA_HRV_CATATAN_KEJUJURAN,
  };
  if (!block) return kosong;
  if (block.statusData === "belum cukup") {
    return {
      ...kosong,
      tampil: true,
      belumCukup: true,
      ringkas: "Data HRV belum cukup untuk membentuk pita pribadimu.",
      alasan: block.alasan ?? null,
      catatanBlok: block.catatan ?? null,
      jendelaTeks: block.jendelaGulir?.malamValid != null && block.jendelaGulir?.malamMinimum != null
        ? `Baru ${Math.round(block.jendelaGulir.malamValid)} dari ${Math.round(block.jendelaGulir.malamMinimum)} malam minimum pada jendela 7 hari terakhir yang tercatat.`
        : null,
      baselineTeks: block.baseline?.malamValid != null && block.baseline?.malamMinimum != null
        ? `Baru ${Math.round(block.baseline.malamValid)} dari ${Math.round(block.baseline.malamMinimum)} malam minimum pada jendela kebiasaan yang tercatat.`
        : null,
    };
  }
  if (block.statusData !== "cukup") return kosong;
  if (block.rmssdGulirMs == null || block.pitaBawahMs == null || block.pitaAtasMs == null || !block.posisi) return kosong;
  const posisi = block.posisi;
  return {
    tampil: true,
    belumCukup: false,
    judul: PITA_HRV_JUDUL,
    posisiTeks: posisi,
    ringkas: `Rata-rata HRV 7 malam terakhir ${posisi}.`,
    gulirTeks: `${fmtDesimal1Id(block.rmssdGulirMs)} ms`,
    gulirSub: "rata-rata 7 malam terakhir",
    pitaTeks: `${fmtDesimal1Id(block.pitaBawahMs)}–${fmtDesimal1Id(block.pitaAtasMs)} ms`,
    lnTeks: fmtLn3Id(block.lnRmssd7Hari),
    cvTeks: block.cv7HariPersen != null ? `${fmtDesimal1Id(block.cv7HariPersen)}%` : null,
    labelBlok: block.label ?? null,
    alasan: null,
    catatanBlok: block.catatan ?? null,
    jendelaTeks: block.jendelaGulir?.malamValid != null ? `dari ${Math.round(block.jendelaGulir.malamValid)} malam yang tercatat dalam 7 hari terakhir` : null,
    baselineTeks: block.baseline?.malamValid != null && block.baseline?.hari != null ? `pita dibentuk dari ${Math.round(block.baseline.malamValid)} malam dalam ${Math.round(block.baseline.hari)} hari kebiasaan sebelumnya` : null,
    catatanKejujuran: PITA_HRV_CATATAN_KEJUJURAN,
  };
}

// ---------- Blueprint v2.0: view-model Kesiapan Hari Ini (M1) ----------
// Zona blok (Hijau/Kuning/Merah) diterjemahkan PERSIS kata SPEC:
// Hijau "Siap beraktivitas", Kuning "Sedang — atur beban", Merah
// "Pulih dulu". Status blok "belum cukup data" → kartu tampil TANPA
// skor (teks blok apa adanya), tidak ada angka karangan. Bobot yang
// tampil adalah bobotDipakai blok, bukan konstanta klien.
// ---------- Bundel D142-G: view-model tahap Space (SI-16/19/26/27/15/29/30) ----------
// Salinan identik di klien; dibuktikan AG77–AG81. Semua angka & teks
// FINAL dari blok pipeline — view-model hanya memilih field &
// memformat Indonesia.
export function fmtDesId(v: number | null | undefined, maxFrac = 2): string {
  if (v == null || !Number.isFinite(v)) return "belum cukup data";
  return v.toLocaleString("id-ID", { maximumFractionDigits: maxFrac });
}

export type F02Keteraturan = NonNullable<FiturGelombang1["f02KeteraturanTidur"]>;

export type F03Hutang = NonNullable<FiturGelombang1["f03HutangTidurPeluruhan"]>;

export type DetailSeri = z.infer<typeof activityDetailShape>;

// SI-16: penyajian hutang tidur — angka depan = defisit 7 malam
// TERUKUR bila blok membawanya; pita model turun ke expander;
// labelKejujuran tampil; TANPA tanggal lunas apa pun. Blok lama
// (tanpa field terukur) → mode "warisan": penyajian lama persis.
export interface HutangTidurVM {
  tampil: boolean;
  mode: "terukur" | "warisan" | null;
  angkaDepanTeks: string | null;
  angkaDepanLabel: string | null;
  teksTerukur: string | null;
  rincian: { tanggal: string; tanggalLabel: string; durasiTeks: string; defisitTeks: string }[];
  pitaLabel: string | null;
  pitaRentangTeks: string | null;
  pitaModelTeks: string | null;
  pitaCatatan: string | null;
  labelKejujuran: string | null;
  jembatan: string | null;
  hutangTeksWarisan: string | null;
  rentangWarisanTeks: string | null;
  hutangModelWarisanTeks: string | null;
}

export function hutangTidurView(f03: F03Hutang | null | undefined): HutangTidurVM {
  const kosong: HutangTidurVM = {
    tampil: false, mode: null, angkaDepanTeks: null, angkaDepanLabel: null,
    teksTerukur: null, rincian: [], pitaLabel: null, pitaRentangTeks: null,
    pitaModelTeks: null, pitaCatatan: null, labelKejujuran: null, jembatan: null,
    hutangTeksWarisan: null, rentangWarisanTeks: null, hutangModelWarisanTeks: null,
  };
  if (!f03) return kosong;
  const rentang = f03.rentangHutangJam;
  const warisan: HutangTidurVM = {
    ...kosong,
    tampil: true,
    mode: "warisan",
    hutangTeksWarisan: f03.hutangTeks ?? null,
    rentangWarisanTeks: rentang && rentang.bawahJam != null && rentang.atasJam != null
      ? `${Math.round(rentang.bawahJam)}–${Math.round(rentang.atasJam)} jam`
      : (f03.hutangJam != null ? `${fmtDesId(f03.hutangJam)} jam` : "belum cukup data"),
    hutangModelWarisanTeks: f03.hutangJam != null ? `${fmtDesimal1Id(f03.hutangJam)} jam` : null,
  };
  if (f03.defisit7MalamTerukurJam == null) return warisan;
  const pita = f03.pitaModelKualitatif ?? null;
  const pitaRentang = pita?.rentangJam ?? null;
  return {
    ...warisan,
    mode: "terukur",
    angkaDepanTeks: `${fmtAcwrId(f03.defisit7MalamTerukurJam)} jam`,
    angkaDepanLabel: "kurang tidur terukur dalam 7 malam terakhir",
    teksTerukur: f03.defisit7MalamTeks ?? null,
    rincian: (f03.defisit7MalamRincian ?? []).map((r) => ({
      tanggal: r.tanggal,
      tanggalLabel: fmtTanggalId(r.tanggal),
      durasiTeks: r.durasiJam != null ? `${fmtAcwrId(r.durasiJam)} jam` : "—",
      defisitTeks: r.defisitJam != null ? `${fmtAcwrId(r.defisitJam)} jam` : "—",
    })),
    pitaLabel: pita?.label ?? null,
    pitaRentangTeks: pitaRentang && pitaRentang.bawahJam != null && pitaRentang.atasJam != null
      ? `${Math.round(pitaRentang.bawahJam)}–${Math.round(pitaRentang.atasJam)} jam`
      : null,
    pitaModelTeks: pita?.hutangModelJam != null ? `${fmtDesimal1Id(pita.hutangModelJam)} jam` : null,
    pitaCatatan: pita?.catatan ?? null,
    labelKejujuran: f03.labelKejujuran ?? null,
    jembatan: f03.jembatanModelHutang ?? null,
  };
}

// SI-15: geser jam tidur hari bebas vs hari kerja. Keluaran VM
// TIDAK pernah memuat label "SRI" — angka ini bukan indeks itu.
export interface SocialJetlagVM {
  tampil: boolean;
  selisihTeks: string | null;
  arahTeks: string | null;
  kerjaTeks: string | null;
  bebasTeks: string | null;
  nTeks: string | null;
  catatan: string | null;
}

export function socialJetlagView(f02: F02Keteraturan | null | undefined): SocialJetlagVM {
  const kosong: SocialJetlagVM = {
    tampil: false, selisihTeks: null, arahTeks: null,
    kerjaTeks: null, bebasTeks: null, nTeks: null, catatan: null,
  };
  const sj = f02?.socialJetlag ?? null;
  if (!sj) return kosong;
  if (sj.selisihMenit == null) {
    return { ...kosong, catatan: sj.catatan ?? null };
  }
  return {
    tampil: true,
    selisihTeks: `${fmtDesimal1Id(sj.selisihMenit)} menit`,
    arahTeks: sj.arah ?? null,
    kerjaTeks: sj.titikTengahHariKerja ?? null,
    bebasTeks: sj.titikTengahHariBebas ?? null,
    nTeks: sj.nHariKerja != null && sj.nHariBebas != null
      ? `dari ${Math.round(sj.nHariKerja)} malam hari kerja dan ${Math.round(sj.nHariBebas)} malam hari bebas`
      : null,
    catatan: sj.catatan ?? null,
  };
}

// SI-26: kartu "Detak jantung malam". Blok "belum cukup" karena
// baseline belum mencapai malam minimum TETAP menampilkan nilai
// malam target (malamnya sendiri terbukti lewat gerbang cakupan);
// yang dinyatakan belum cukup hanyalah pembandingnya.
export const HR_MALAM_JUDUL = "Detak jantung malam";

export interface HrMalamVM {
  tampil: boolean;
  judul: string;
  cukup: boolean;
  medianTeks: string | null;
  minimumTeks: string | null;
  ringkas: string | null;
  baselineTeks: string | null;
  statusTeks: string | null;
  alasan: string | null;
  cakupanTeks: string | null;
  labelBlok: string | null;
  catatan: string | null;
  metode: string | null;
}
export { radarAnomaliShape } from "./leaf";
export { lonjakanSesiShape } from "./leaf";
export { kecerdasanLariSesiShape } from "./leaf";
export { kecerdasanLariShape } from "./leaf";
export { stresResiliensiShape } from "./leaf";
export { healthspanShape } from "./leaf";
export { rencanaAdaptifShape } from "./leaf";
export { healthspanLenient } from "./leaf";
export { kecerdasanLariLenient } from "./leaf";
export { radarAnomaliLenient } from "./leaf";
export { rencanaAdaptifLenient } from "./leaf";
export { stresResiliensiLenient } from "./leaf";
