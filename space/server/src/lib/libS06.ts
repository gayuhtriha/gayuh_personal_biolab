// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 6 dari 27; perilaku identik, hanya struktur berkas.
import { answerTimingShape } from "./leaf";
import { kesiapanKomponenShape } from "./leaf";
import { kesiapanShape } from "./leaf";
import { bebanLatihanShape } from "./leaf";
import { pelatihTidurShape } from "./leaf";
import { briefMalamShape } from "./leaf";
import { konteksHidupShape } from "./leaf";
import { z } from "@hatch/space-sdk";






import { KARTU_LABEL_DARI_DATAMU, kartuEntriTeks, kartuSorotan } from "./libS05";
import type { AnalisisAktivitas, KartuBarisVM, KartuHarian, KartuHarianBaris, KartuHarianVM, KartuSorotanVM } from "./libS05";
import { fmtDesimal1Id, fmtTanggalId } from "./libS11";

// View-model MURNI kartu "Hari ini sebaiknya bagaimana" (salinan
// identik di klien; dibuktikan tes AG51–AG54). Aturan keras: jumlah
// baris pagi yang dirender == jumlah blok.pagi dan TIDAK PERNAH > 3
// (dibatasi maksPagi blok, plafon keras 3); pagiKosong=true → nol
// baris pagi + alasanPagiKosong apa adanya; semua teks & label
// diteruskan kata per kata dari blok.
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

// Fixture blok kartuHarian untuk tes AG51–AG54: nilai PERSIS blok nyata
// snapshot Gelombang Cuaca (2 Des 2026) — pola fixture AG43/AG44.
export function kartuHarianFixtureBlok(): KartuHarian {
  return {
    versi: 1,
    tanggal: "2026-12-02",
    judul: "Hari ini sebaiknya bagaimana",
    sumber: "blok snapshot terhitung: fiturGelombang1, days, dailyHistoryCompact, analisisPascaOlahraga, penghubungKejadian",
    pagi: [
      {
        id: "A-berkendara",
        teks: "Semalam kamu tidur 1,15 jam. Dalam studi kecelakaan populasi besar, tidur di bawah 4 jam berhubungan dengan risiko menjadi penyebab kecelakaan belasan kali lebih tinggi. Bila harus berkendara jauh hari ini, pertimbangkan berangkat setelah tidur siang singkat, bergantian menyetir, atau menunda perjalanan yang tidak mendesak.",
        labelSumber: "berlaku umum dari literatur",
        alasanSatuKalimat: "Baris ini muncul karena tidur semalam 1,15 jam — di bawah ambang 4 jam.",
        angkaKunci: { tidurSemalamJam: 1.15, ambangEkstremJam: 4.0, hutangTidurModelJam: 70.61 },
        hariBerurutan: 1,
      },
      {
        id: "B-beban-pikir",
        teks: "Pemulihanmu semalam di bawah kebiasaanmu sendiri. Yang paling terpengaruh pada hari seperti ini adalah perhatian yang bertahan lama dan ketelitian — bukan kemampuanmu berpikir. Taruh pekerjaan yang paling menuntut fokus di awal hari, beri jeda lebih sering, dan bila ada keputusan besar yang tidak mendesak, menundanya ke besok adalah pilihan yang didukung bukti. Kopi akan membantu rasa kantuk, tetapi studi menunjukkan kualitas keputusan tetap menurun meski rasa kantuk hilang.",
        labelSumber: "berlaku umum dari literatur",
        alasanSatuKalimat: "Baris ini muncul karena tidur semalam 1,15 jam dan 5 sinyal tubuhmu menyimpang searah-buruk hari ini.",
        angkaKunci: { tidurSemalamJam: 1.15, jumlahSinyalBurukF01: 5 },
        hariBerurutan: 1,
      },
      {
        id: "C-gerak-ringan",
        teks: "Setelah malam 1,15 jam dan sesi berat kemarin (Tennis, 245,8 menit), hari ini lebih cocok untuk gerak ringan — jalan santai atau peregangan.",
        labelSumber: "dari datamu",
        alasanSatuKalimat: "Baris ini muncul karena tidur semalam di bawah 5 jam dan beban sesi kemarin 166,4 berada di atas nilai tengah beban semua aktivitasmu 37,8.",
        angkaKunci: { tidurSemalamJam: 1.15, bebanKemarin: 166.4, nilaiTengahBebanSemua: 37.8, aktivitasKemarin: "Tennis", tanggalKemarin: "2026-12-01" },
        hariBerurutan: 1,
      },
    ],
    pagiKosong: false,
    alasanPagiKosong: null,
    ditekanFrekuensi: [],
    maksPagi: 3,
    sore: {
      tersedia: true,
      id: "D-target-tidur",
      targetTidurJam: "22:32",
      jamKopiTerakhir: "16:32",
      labelSumber: "berlaku umum dari literatur",
      teks: "Target tidur malam ini pukul 22:32 supaya dapat ±8 jam sebelum jam bangun biasamu (06:32). Kopi terakhir untuk target itu: sekitar pukul 16:32 — dalam studi terkontrol, kafein 6 jam sebelum tidur pun masih memangkas tidur lebih dari 1 jam, dan orangnya tidak menyadarinya.",
      alasanSatuKalimat: "Item ini selalu tersedia: dihitung dari nilai tengah jam bangun 14 malam terakhir dikurangi kebutuhan tidurmu.",
      angkaKunci: { nilaiTengahJamBangun: "06:32", kebutuhanTidurJam: 8.0, jedaKopiJam: 6 },
    },
    konteksCuaca: {
      status: "konteks-literatur",
      teks: "Dalam studi populasi sangat besar (lebih dari 7 juta malam dari puluhan ribu pemakai gelang di banyak negara), malam luar yang lebih panas berkaitan dengan tidur yang lebih pendek, terutama karena waktu mulai tidur tertunda. Itu berlaku umum dari literatur — bukan pola personalmu. Pada data tidurmu sendiri, belum ada hubungan cuaca malam yang lolos semua ambang proyek dan cek perancu, jadi tidak ada klaim pola personal yang dibuat.",
      labelSumber: "berlaku umum dari literatur",
      atribusi: "Cuaca luar: Open-Meteo ERA5 — data cuaca dari Open-Meteo (https://open-meteo.com), lisensi CC BY 4.0.",
      pola: [],
    },
    catatan: "Baris kartu adalah saran umum gaya hidup yang dipicu angka terhitung, bukan vonis dan bukan saran medis. Label 'dari datamu' hanya untuk pola/angka dari data user sendiri; angka studi populasi selalu berlabel 'berlaku umum dari literatur'.",
  };
}

// Kalimat jujur status belumCukup — PERSIS SPEC Bagian 4.
export const ANALISIS_BELUM_CUKUP_TEKS = "Data aktivitas ini belum cukup untuk dianalisis.";

// Keterangan mekanisme di kaki bagian analisis (keputusan brief C):
// setia pada mekanisme blok — dihitung kode dari data tercatat,
// diperbarui tiap sinkron manual; tanpa janji analisis seketika dan
// tanpa menyiratkan panggilan model live.
export const ANALISIS_MECHANISME_TEKS = "Analisis ini dihitung dari data yang tercatat dan diperbarui setiap kali sinkron manual dijalankan.";

export interface AnalisisBarisVM { label: string; value: string }

export interface AnalisisAktivitasVM {
  tampil: boolean;
  status: string | null;
  belumCukup: boolean;
  kalimatBelumCukup: string | null;
  narasi: string | null;
  alasanStatus: string[];
  intensitasLabel: string | null;
  intensitasKonteks: string | null;
  perbandinganTeks: string | null;
  malamTeks: string | null;
  ringkasanBaris: AnalisisBarisVM[];
  perbandinganBaris: AnalisisBarisVM[];
  rekorTeks: string[];
  zonaBaris: { label: string; persenTeks: string }[];
  zonaCatatan: string | null;
  esokBaris: AnalisisBarisVM[];
  pola: { id: string; kutipan: string }[];
  mekanismeTeks: string;
}

// View-model MURNI bagian "Analisis sesudah olahraga" di halaman
// detail aktivitas (SPEC Bagian 9). Salinan identik di klien;
// dibuktikan tes AG43/AG44. Aturan keras: narasi & kutipan pola &
// alasanStatus diteruskan APA ADANYA; angka hanya dari fakta blok,
// diformat Indonesia; fakta null tidak dirender (tidak jadi 0).
// SATU pengecualian tampilan (overhaul 2026-12-02, usulan 5a dokumen
// DESAIN_GLASS_OLED): tanggal mentah ISO di dalam KUTIPAN POLA tampil
// dalam format lokal "24 Nov 2026" lewat formatTanggalDalamTeks —
// berlaku pada daftar kutipan pola DAN pada narasi, karena narasi
// data nyata menyematkan kalimat kutipan pola yang sama di dalamnya
// (terbukti pada tangkapan probe detail aktivitas 10 Nov: "contoh
// tanggal: 2026-11-24, …"). Tanggal & makna sama, hanya cara
// menulisnya; selain tanggal, narasi tetap kata per kata.
export const BULAN_SINGKAT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatTanggalDalamTeks(teks: string): string {
  return teks.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_m, y: string, mo: string, d: string) => `${Number(d)} ${BULAN_SINGKAT_ID[Number(mo) - 1] ?? ""} ${y}`);
}

export function analisisAktivitasView(entry: AnalisisAktivitas | null | undefined): AnalisisAktivitasVM {
  const kosong: AnalisisAktivitasVM = {
    tampil: false, status: null, belumCukup: false, kalimatBelumCukup: null,
    narasi: null, alasanStatus: [], intensitasLabel: null, intensitasKonteks: null,
    perbandinganTeks: null, malamTeks: null, ringkasanBaris: [], perbandinganBaris: [],
    rekorTeks: [], zonaBaris: [], zonaCatatan: null, esokBaris: [], pola: [],
    mekanismeTeks: ANALISIS_MECHANISME_TEKS,
  };
  if (!entry) return kosong;
  const status = entry.status ?? null;
  const alasanStatus = (entry.alasanStatus ?? []).filter((s) => typeof s === "string" && s.length > 0);
  if (status === "belumCukup") {
    return {
      ...kosong, tampil: true, status, belumCukup: true,
      kalimatBelumCukup: ANALISIS_BELUM_CUKUP_TEKS, alasanStatus,
    };
  }
  const fakta = entry.fakta ?? null;
  const intensitas = fakta?.intensitas ?? null;
  const pakaiSejenis = intensitas?.labelSejenis != null;
  const intensitasLabel = intensitas ? (pakaiSejenis ? intensitas.labelSejenis : intensitas.labelSemua) ?? null : null;
  const intensitasKonteks = pakaiSejenis && entry.kategoriLabel
    ? `dibanding ${entry.kategoriLabel} sebelumnya`
    : null;
  const pb = fakta?.perbandinganSejenis ?? null;
  let perbandinganTeks: string | null = null;
  if (pb?.pertamaSejenis) {
    perbandinganTeks = "Aktivitas sejenis pertama yang tercatat";
  } else if (pb && pb.jumlahSebelumnya != null && pb.nilaiTengahDurasiMenit != null) {
    perbandinganTeks = `${Math.round(pb.jumlahSebelumnya)} aktivitas sejenis sebelumnya · durasi biasanya sekitar ${Math.round(pb.nilaiTengahDurasiMenit)} menit`;
  } else if (pb && pb.jumlahSebelumnya != null) {
    perbandinganTeks = `${Math.round(pb.jumlahSebelumnya)} aktivitas sejenis sebelumnya`;
  }
  const malam = fakta?.malamBerikut ?? null;
  let malamTeks: string | null = null;
  if (malam) {
    const potongan: string[] = [];
    if (malam.tidurJam != null) potongan.push(`tidur ${fmtDesimal1Id(malam.tidurJam)} jam`);
    if (malam.hrv != null) potongan.push(`HRV ${Math.round(malam.hrv)}`);
    if (potongan.length) malamTeks = `Malam sesudahnya: ${potongan.join(" · ")}`;
  }
  const rk = fakta?.ringkasan ?? null;
  const ringkasanBaris: AnalisisBarisVM[] = [];
  if (rk) {
    if (rk.durasiMenit != null) ringkasanBaris.push({ label: "Durasi", value: `${Math.round(rk.durasiMenit)} menit` });
    if (rk.jarakKm != null) ringkasanBaris.push({ label: "Jarak", value: `${fmtDesimal1Id(rk.jarakKm)} km` });
    if (rk.detakRata != null) ringkasanBaris.push({ label: "Detak rata-rata", value: `${Math.round(rk.detakRata)} kali per menit` });
    if (rk.detakMaks != null) ringkasanBaris.push({ label: "Detak maksimum", value: `${Math.round(rk.detakMaks)} kali per menit` });
    if (rk.kalori != null) ringkasanBaris.push({ label: "Kalori", value: `${Math.round(rk.kalori).toLocaleString("id-ID")} kkal` });
    if (rk.beban != null) ringkasanBaris.push({ label: "Beban aktivitas", value: fmtDesimal1Id(rk.beban) });
  }
  const perbandinganBaris: AnalisisBarisVM[] = [];
  const rekorTeks: string[] = [];
  if (pb) {
    if (pb.nilaiTengahDurasiMenit != null) perbandinganBaris.push({ label: "Durasi biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDurasiMenit)} menit` });
    if (pb.nilaiTengahBeban != null) perbandinganBaris.push({ label: "Beban biasanya (sejenis)", value: fmtDesimal1Id(pb.nilaiTengahBeban) });
    if (pb.nilaiTengahDetakRata != null) perbandinganBaris.push({ label: "Detak rata-rata biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDetakRata)} kali per menit` });
    if (pb.selisihDurasiPersen != null) perbandinganBaris.push({ label: "Selisih durasi dari biasanya", value: `${pb.selisihDurasiPersen > 0 ? "+" : ""}${fmtDesimal1Id(pb.selisihDurasiPersen)}%` });
    if (pb.rekorDurasi) rekorTeks.push("Durasi terlama untuk jenis ini sejauh ini");
    if (pb.rekorBeban) rekorTeks.push("Beban terberat untuk jenis ini sejauh ini");
    if (pb.pertamaSejenis) rekorTeks.push("Aktivitas sejenis pertama yang tercatat");
  }
  const zona = fakta?.zonaDetak ?? null;
  const zonaBaris = zona
    ? zona.zona.filter((z) => z.persen != null).map((z) => ({ label: z.label ?? "", persenTeks: `${fmtDesimal1Id(z.persen)}%` }))
    : [];
  const zonaCatatan = zonaBaris.length
    ? "Persentase zona adalah bagian dari catatan detak selama aktivitas, bukan menit pasti."
    : null;
  const esok = fakta?.esokHari ?? null;
  const esokBaris: AnalisisBarisVM[] = [];
  if (esok) {
    if (esok.detakIstirahat != null) esokBaris.push({ label: "Detak jantung istirahat", value: `${Math.round(esok.detakIstirahat)} kali per menit` });
    if (esok.bbTertinggi != null) esokBaris.push({ label: "Body Battery tertinggi", value: `${Math.round(esok.bbTertinggi)}` });
  }
  return {
    tampil: true,
    status,
    belumCukup: false,
    kalimatBelumCukup: null,
    narasi: entry.narasi != null ? formatTanggalDalamTeks(entry.narasi) : null,
    alasanStatus,
    intensitasLabel,
    intensitasKonteks,
    perbandinganTeks,
    malamTeks,
    ringkasanBaris,
    perbandinganBaris,
    rekorTeks,
    zonaBaris,
    zonaCatatan,
    esokBaris,
    pola: (entry.polaRujukan ?? []).map((p) => ({ id: p.id, kutipan: formatTanggalDalamTeks(p.kutipan) })),
    mekanismeTeks: ANALISIS_MECHANISME_TEKS,
  };
}

export interface AnalisisKeadaanInput {
  jumlahAktivitas: number;
  lengkap: number;
  sebagian: number;
  belumCukup: number;
  hariTerpindaiSampai: string | null;
  jumlahPeristiwa: number | null;
  catatanKejujuran: string | null;
}

export interface AnalisisKeadaanVM {
  ringkasanTeks: string;
  pindaiTeks: string | null;
  peristiwaTeks: string | null;
  catatanKejujuran: string | null;
}

// Baris keadaan analisis baca-saja untuk Diagnostik (brief D):
// teks awam terbangun dari ringkasan + penanda + peristiwa blok
// (bentuk masukan = keluaran analisisKeadaan getDiagnostics).
// Salinan identik di klien; dibuktikan tes AG45.
export function analisisKeadaanView(keadaan: AnalisisKeadaanInput | null | undefined): AnalisisKeadaanVM | null {
  if (!keadaan) return null;
  const bagian: string[] = [];
  if (keadaan.lengkap > 0) bagian.push(`${keadaan.lengkap} lengkap`);
  if (keadaan.sebagian > 0) bagian.push(`${keadaan.sebagian} sebagian`);
  if (keadaan.belumCukup > 0) bagian.push(`${keadaan.belumCukup} belum cukup data`);
  const ringkasanTeks = `${keadaan.jumlahAktivitas} aktivitas sudah dianalisis${bagian.length ? `: ${bagian.join(", ")}` : ""}`;
  const pindaiTeks = keadaan.hariTerpindaiSampai ? `Data terpindai sampai ${fmtTanggalId(keadaan.hariTerpindaiSampai)}` : null;
  const peristiwaTeks = keadaan.jumlahPeristiwa != null ? `${keadaan.jumlahPeristiwa} peristiwa terindeks` : null;
  return {
    ringkasanTeks,
    pindaiTeks,
    peristiwaTeks,
    catatanKejujuran: keadaan.catatanKejujuran ?? null,
  };
}



export type AnswerTiming = z.infer<typeof answerTimingShape>;









export type Kesiapan = z.infer<typeof kesiapanShape>;

export type KesiapanKomponen = z.infer<typeof kesiapanKomponenShape>;





export type BebanLatihan = z.infer<typeof bebanLatihanShape>;





export type PelatihTidur = z.infer<typeof pelatihTidurShape>;





export type BriefMalam = z.infer<typeof briefMalamShape>;





export type KonteksHidup = z.infer<typeof konteksHidupShape>;


export { boolNO } from "./leaf";
export { answerTimingShape } from "./leaf";
export { chatContextStoredShape } from "./leaf";
export { kesiapanKomponenShape } from "./leaf";
export { kesiapanShape } from "./leaf";
export { bebanLatihanShape } from "./leaf";
export { pelatihTidurShape } from "./leaf";
export { briefMalamShape } from "./leaf";
export { konteksHidupShape } from "./leaf";
export { bebanLatihanLenient } from "./leaf";
export { briefMalamLenient } from "./leaf";
export { kesiapanLenient } from "./leaf";
export { konteksHidupLenient } from "./leaf";
export { pelatihTidurLenient } from "./leaf";
