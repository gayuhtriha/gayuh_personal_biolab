// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 3 dari 38; perilaku identik, hanya struktur berkas.
import type { F02Keteraturan, F03Hutang } from "./libC01";
import { KARTU_LABEL_DARI_DATAMU, angkaKunciNum, fmtAngkaAwam } from "./libC02";
import type { KartuBarisVM, KartuHarian, KartuHarianBaris, KartuHarianVM, KartuSorotanVM, PitaHrv, PolaWawasan, PolaWawasanPola } from "./libC02";
import { fmtAcwrId, fmtTanggalId } from "./libC06";
import { fmtDes1Id, fmtDesId } from "../components/libC12";
import type { Detail } from "../components/libC12";

export function kartuSorotan(ak: Record<string, unknown> | null | undefined): KartuSorotanVM[] {
  const out: KartuSorotanVM[] = [];
  if (!ak) return out;
  const tidur = angkaKunciNum(ak, "tidurSemalamJam");
  if (tidur != null) out.push({ nilai: fmtAngkaAwam(tidur), label: "jam tidur semalam" });
  const beban = angkaKunciNum(ak, "bebanKemarin");
  if (beban != null) out.push({ nilai: fmtAngkaAwam(beban), label: "beban sesi kemarin" });
  return out;
}

export function kartuEntriTeks(e: Record<string, unknown>): string | null {
  for (const k of ["teks", "kutipan", "alasan", "alasanSatuKalimat", "label", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}

export function kartuHarianView(block: KartuHarian | null | undefined): KartuHarianVM {
  const kosong: KartuHarianVM = {
    tampil: false, judul: null, pagiKosong: false, alasanPagiKosong: null,
    pagi: [], sore: null, ditekanTeks: [], cuaca: null, catatan: null,
  };
  if (!block) return kosong;
  const pagiKosong = block.pagiKosong === true;
  const plafon = Math.max(0, Math.min(3, block.maksPagi ?? 3));
  const pagi: KartuBarisVM[] = pagiKosong
    ? []
    : (block.pagi ?? []).slice(0, plafon).map((b: KartuHarianBaris) => ({
        id: b.id,
        teks: b.teks,
        labelSumber: b.labelSumber,
        sorotan: kartuSorotan(b.angkaKunci),
        alasan: b.alasanSatuKalimat ?? null,
      }));
  const soreBlok = block.sore ?? null;
  const sore = soreBlok && soreBlok.tersedia !== false && soreBlok.teks
    ? {
        teks: soreBlok.teks,
        labelSumber: soreBlok.labelSumber ?? null,
        targetTidurJam: soreBlok.targetTidurJam ?? null,
        jamKopiTerakhir: soreBlok.jamKopiTerakhir ?? null,
        alasan: soreBlok.alasanSatuKalimat ?? null,
      }
    : null;
  const ditekanTeks = (block.ditekanFrekuensi ?? [])
    .map((e) => kartuEntriTeks(e))
    .filter((s): s is string => s != null);
  const cuacaBlok = block.konteksCuaca ?? null;
  let cuaca: KartuHarianVM["cuaca"] = null;
  if (cuacaBlok) {
    const polaPersonal = cuacaBlok.status === "pola-personal";
    const polaBaris: KartuBarisVM[] = polaPersonal
      ? (cuacaBlok.pola ?? [])
          .map((e, i): KartuBarisVM | null => {
            const teks = kartuEntriTeks(e);
            return teks ? { id: `cuaca-pola-${i}`, teks, labelSumber: KARTU_LABEL_DARI_DATAMU, sorotan: [] as KartuSorotanVM[], alasan: null } : null;
          })
          .filter((b): b is KartuBarisVM => b != null)
      : [];
    cuaca = {
      status: cuacaBlok.status ?? null,
      teks: cuacaBlok.teks ?? null,
      labelSumber: cuacaBlok.labelSumber ?? null,
      atribusi: cuacaBlok.atribusi ?? null,
      polaBaris,
      polaSebagaiBaris: polaPersonal,
    };
  }
  return {
    tampil: true,
    judul: block.judul ?? null,
    pagiKosong,
    alasanPagiKosong: pagiKosong ? (block.alasanPagiKosong ?? null) : null,
    pagi,
    sore,
    ditekanTeks,
    cuaca,
    catatan: block.catatan ?? null,
  };
}

// ---------- Program Blueprint v2.0: view-model (salinan identik server; AG56–AG65) ----------
export function labelKeyakinanAwam(kode: string | null | undefined): string | null {
  if (!kode) return null;
  if (kode === "pola") return "Pola yang cukup kuat";
  if (kode === "indikasi_awal") return "Indikasi awal — data masih sedikit";
  if (kode === "data_belum_cukup") return "Data belum cukup";
  return kode;
}

export function teksDariRecord(e: Record<string, unknown> | null | undefined): string | null {
  if (!e) return null;
  for (const k of ["teks", "saran", "label", "alasan", "judul", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}

// ---------- Tahap 2 W08 (D138-G): view-model kartu Pola Wawasan ----------
// Kartu ramping Dashboard lapisan 2 (salinan identik di server;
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
// Salinan identik server (dibuktikan tes AG75): kartu ramping —
// judul + satu baris ringkas (posisi saat ini) + angka kunci
// menonjol (nilai gulir 7 malam vs pita pribadi); rincian di
// expander. statusData "belum cukup" → kartu tampil jujur TANPA
// angka; blok absen → tampil=false → kartu TIDAK dirender.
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
    gulirTeks: `${fmtDes1Id(block.rmssdGulirMs)} ms`,
    gulirSub: "rata-rata 7 malam terakhir",
    pitaTeks: `${fmtDes1Id(block.pitaBawahMs)}–${fmtDes1Id(block.pitaAtasMs)} ms`,
    lnTeks: fmtLn3Id(block.lnRmssd7Hari),
    cvTeks: block.cv7HariPersen != null ? `${fmtDes1Id(block.cv7HariPersen)}%` : null,
    labelBlok: block.label ?? null,
    alasan: null,
    catatanBlok: block.catatan ?? null,
    jendelaTeks: block.jendelaGulir?.malamValid != null ? `dari ${Math.round(block.jendelaGulir.malamValid)} malam yang tercatat dalam 7 hari terakhir` : null,
    baselineTeks: block.baseline?.malamValid != null && block.baseline?.hari != null ? `pita dibentuk dari ${Math.round(block.baseline.malamValid)} malam dalam ${Math.round(block.baseline.hari)} hari kebiasaan sebelumnya` : null,
    catatanKejujuran: PITA_HRV_CATATAN_KEJUJURAN,
  };
}

// ---------- Bundel D142-G: view-model tahap Space (SI-16/19/26/27/15/29/30) ----------
// Salinan identik di server; dibuktikan AG77–AG81. Semua angka & teks
// FINAL dari blok pipeline — view-model hanya memilih field &
// memformat Indonesia.
export type DetailSeri = Detail;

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
    hutangModelWarisanTeks: f03.hutangJam != null ? `${fmtDes1Id(f03.hutangJam)} jam` : null,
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
    pitaModelTeks: pita?.hutangModelJam != null ? `${fmtDes1Id(pita.hutangModelJam)} jam` : null,
    pitaCatatan: pita?.catatan ?? null,
    labelKejujuran: f03.labelKejujuran ?? null,
    jembatan: f03.jembatanModelHutang ?? null,
  };
}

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
    selisihTeks: `${fmtDes1Id(sj.selisihMenit)} menit`,
    arahTeks: sj.arah ?? null,
    kerjaTeks: sj.titikTengahHariKerja ?? null,
    bebasTeks: sj.titikTengahHariBebas ?? null,
    nTeks: sj.nHariKerja != null && sj.nHariBebas != null
      ? `dari ${Math.round(sj.nHariKerja)} malam hari kerja dan ${Math.round(sj.nHariBebas)} malam hari bebas`
      : null,
    catatan: sj.catatan ?? null,
  };
}

export const HR_MALAM_JUDUL = "Detak jantung malam";
