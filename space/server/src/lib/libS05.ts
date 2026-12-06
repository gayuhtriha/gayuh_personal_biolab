// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 5 dari 27; perilaku identik, hanya struktur berkas.
import { wawasanAtAGlanceShape } from "./leaf";
import { konteksChatShape } from "./leaf";
import { penghubungKejadianShape } from "./leaf";
import { polaWawasanPolaShape } from "./leaf";
import { polaWawasanShape } from "./leaf";
import { pitaHrvShape } from "./leaf";
import { petaPanasDetakJamShape } from "./leaf";
import { hrMalamShape } from "./leaf";
import { kerataanMingguShape } from "./leaf";
import { analisisAktivitasShape } from "./leaf";
import { analisisPascaOlahragaShape } from "./leaf";
import { kartuHarianBarisShape } from "./leaf";
import { kartuHarianShape } from "./leaf";
import { z } from "@hatch/space-sdk";







import { angkaKunciNum, fmtAngkaAwam } from "./libS10";



export type WawasanAtAGlance = z.infer<typeof wawasanAtAGlanceShape>;





export type KonteksChat = z.infer<typeof konteksChatShape>;







export type PenghubungKejadian = z.infer<typeof penghubungKejadianShape>;







export type PolaWawasan = z.infer<typeof polaWawasanShape>;

export type PolaWawasanPola = z.infer<typeof polaWawasanPolaShape>;







export type PitaHrv = z.infer<typeof pitaHrvShape>;

export type PetaPanasDetakJam = z.infer<typeof petaPanasDetakJamShape>;





export type HrMalam = z.infer<typeof hrMalamShape>;





export type KerataanMinggu = z.infer<typeof kerataanMingguShape>;



















export type AnalisisPascaOlahraga = z.infer<typeof analisisPascaOlahragaShape>;

export type AnalisisAktivitas = z.infer<typeof analisisAktivitasShape>;











export type KartuHarian = z.infer<typeof kartuHarianShape>;

export type KartuHarianBaris = z.infer<typeof kartuHarianBarisShape>;



// Dua label sumber yang sah pada blok kartuHarian (persis dari blok).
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

// Sorotan angka kunci baris pagi: HANYA dari angkaKunci blok, diformat
// Indonesia — tidur semalam (jam) lebih dulu, lalu beban sesi kemarin.
// Tidak ada angka lain yang diciptakan perender.
export function kartuSorotan(ak: Record<string, unknown> | null | undefined): KartuSorotanVM[] {
  const out: KartuSorotanVM[] = [];
  if (!ak) return out;
  const tidur = angkaKunciNum(ak, "tidurSemalamJam");
  if (tidur != null) out.push({ nilai: fmtAngkaAwam(tidur), label: "jam tidur semalam" });
  const beban = angkaKunciNum(ak, "bebanKemarin");
  if (beban != null) out.push({ nilai: fmtAngkaAwam(beban), label: "beban sesi kemarin" });
  return out;
}

// Teks tampil satu entri record terbuka (pola cuaca / ditekan
// frekuensi): field teksual pertama yang terisi, apa adanya.
export function kartuEntriTeks(e: Record<string, unknown>): string | null {
  for (const k of ["teks", "kutipan", "alasan", "alasanSatuKalimat", "label", "id"]) {
    const v = e[k];
    if (typeof v === "string" && v.trim().length > 0) return v;
  }
  return null;
}
export { wawasanAtAGlanceShape } from "./leaf";
export { konteksChatShape } from "./leaf";
export { penghubungPolaShape } from "./leaf";
export { penghubungKejadianShape } from "./leaf";
export { polaWawasanPolaShape } from "./leaf";
export { polaWawasanShape } from "./leaf";
export { pitaHrvJendelaShape } from "./leaf";
export { pitaHrvShape } from "./leaf";
export { hrMalamShape } from "./leaf";
export { kerataanMingguShape } from "./leaf";
export { analisisRingkasanShape } from "./leaf";
export { analisisIntensitasShape } from "./leaf";
export { analisisPerbandinganShape } from "./leaf";
export { analisisZonaDetakShape } from "./leaf";
export { analisisMalamBerikutShape } from "./leaf";
export { analisisEsokHariShape } from "./leaf";
export { analisisAktivitasShape } from "./leaf";
export { analisisPascaOlahragaShape } from "./leaf";
export { kartuHarianBarisShape } from "./leaf";
export { kartuHarianSoreShape } from "./leaf";
export { kartuHarianCuacaShape } from "./leaf";
export { kartuHarianShape } from "./leaf";
export { analisisPascaOlahragaLenient } from "./leaf";
export { hrMalamLenient } from "./leaf";
export { kartuHarianLenient } from "./leaf";
export { kerataanMingguLenient } from "./leaf";
export { konteksChatLenient } from "./leaf";
export { penghubungKejadianLenient } from "./leaf";
export { pitaHrvLenient } from "./leaf";
export { petaPanasDetakJamShape } from "./leaf";
export { petaPanasDetakJamLenient } from "./leaf";
export { polaWawasanLenient } from "./leaf";
export { wawasanAtAGlanceLenient } from "./leaf";
