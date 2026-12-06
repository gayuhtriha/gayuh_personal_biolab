// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 4 dari 38; perilaku identik, hanya struktur berkas.
import { fmtAngkaAwam } from "./libC02";
import type { BebanLatihan, BriefMalam, HrMalam, KerataanMinggu, Kesiapan, KesiapanKomponen, PelatihTidur } from "./libC02";
import { HR_MALAM_JUDUL, labelKeyakinanAwam } from "./libC03";
import type { DetailSeri } from "./libC03";
import { fmtAcwrId, fmtTanggalId } from "./libC06";
import { fmtDes1Id, fmtDesId } from "../components/libC12";
import type { Detail } from "../components/libC12";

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

export function hrMalamView(block: HrMalam | null | undefined): HrMalamVM {
  const kosong: HrMalamVM = {
    tampil: false, judul: HR_MALAM_JUDUL, cukup: false,
    medianTeks: null, minimumTeks: null, ringkas: null,
    baselineTeks: null, statusTeks: null, alasan: null,
    cakupanTeks: null, labelBlok: null, catatan: null, metode: null,
  };
  if (!block) return kosong;
  const malam = block.malamTarget ?? null;
  const medianTeks = malam?.medianBpm != null ? `${fmtDes1Id(malam.medianBpm)} bpm` : null;
  const minimumTeks = malam?.minimumBergulirBpm != null ? `${fmtDes1Id(malam.minimumBergulirBpm)} bpm` : null;
  const cakupanTeks = malam?.nTitik != null && malam?.cakupanPersen != null
    ? `dari ${Math.round(malam.nTitik)} titik detak selama tidur · mencakup ${fmtDes1Id(malam.cakupanPersen)}% jendela tidur`
    : null;
  if (block.statusData === "cukup") {
    if (medianTeks == null || block.baseline?.medianBpm == null) return kosong;
    return {
      ...kosong,
      tampil: true,
      cukup: true,
      medianTeks,
      minimumTeks,
      ringkas: block.label ?? (block.posisi ? `Detak median malam ini ${block.posisi}.` : null),
      baselineTeks: `kebiasaanmu ${fmtDes1Id(block.baseline.medianBpm)} bpm`,
      cakupanTeks,
      labelBlok: block.label ?? null,
      catatan: block.catatan ?? null,
      metode: block.metode ?? null,
    };
  }
  const base = block.baseline ?? null;
  const statusTeks = base?.malamValid != null && base?.malamMinimum != null
    ? `Pembanding kebiasaanmu belum cukup: baru ${Math.round(base.malamValid)} dari ${Math.round(base.malamMinimum)} malam minimum tercatat pada jendela ${Math.round(base.hari ?? 28)} hari — nilai malammu tetap tampil, perbandingannya menyusul sesudah malam valid berikutnya terkumpul.`
    : "Pembanding kebiasaanmu belum cukup malam tercatat.";
  return {
    ...kosong,
    tampil: true,
    cukup: false,
    medianTeks,
    minimumTeks,
    ringkas: medianTeks != null
      ? "Nilai detak malammu semalam sudah terukur; pembanding kebiasaanmu masih dikumpulkan."
      : "Detak malam semalam belum cukup terukur untuk dinilai.",
    statusTeks,
    alasan: block.alasan ?? null,
    cakupanTeks,
    catatan: block.catatan ?? null,
    metode: block.metode ?? null,
  };
}

export const KERATAAN_JUDUL = "Kerataan minggu latihan";

export interface KerataanMingguVM {
  tampil: boolean;
  judul: string;
  cukup: boolean;
  kerataanTeks: string | null;
  persentilTeks: string | null;
  ringkas: string | null;
  bebanTeks: string | null;
  alasan: string | null;
  labelBlok: string | null;
  catatan: string | null;
  metode: string | null;
}

export function kerataanMingguView(block: KerataanMinggu | null | undefined): KerataanMingguVM {
  const kosong: KerataanMingguVM = {
    tampil: false, judul: KERATAAN_JUDUL, cukup: false,
    kerataanTeks: null, persentilTeks: null, ringkas: null,
    bebanTeks: null, alasan: null, labelBlok: null,
    catatan: null, metode: null,
  };
  if (!block) return kosong;
  if (block.statusData !== "cukup" || block.kerataan == null) {
    return {
      ...kosong,
      tampil: true,
      alasan: block.alasan ?? "Data beban minggu ini belum cukup untuk dinilai kerataannya.",
      catatan: block.catatan ?? null,
      metode: block.metode ?? null,
    };
  }
  return {
    ...kosong,
    tampil: true,
    cukup: true,
    kerataanTeks: fmtAcwrId(block.kerataan),
    persentilTeks: block.persentilPribadi != null && block.nMingguRiwayat != null
      ? `persentil ${fmtDesId(block.persentilPribadi, 1)} dari ${Math.round(block.nMingguRiwayat)} minggu riwayatmu`
      : null,
    ringkas: block.label ?? null,
    bebanTeks: block.rataRataTrimpHarian != null && block.sdTrimpHarian != null
      ? `beban harian rata-rata ${fmtDes1Id(block.rataRataTrimpHarian)}, menyebar ±${fmtDes1Id(block.sdTrimpHarian)} dari hari ke hari`
      : null,
    labelBlok: block.label ?? null,
    catatan: block.catatan ?? null,
    metode: block.metode ?? null,
  };
}

export interface SeriAktivitasVM {
  mode: "inline" | "rujukan" | "tidakAda";
  nTitik: number | null;
  berkas: string | null;
  sha256: string | null;
}

export function seriAktivitasView(detail: DetailSeri | null | undefined): SeriAktivitasVM {
  if (detail?.series && detail.series.length > 0) {
    return { mode: "inline", nTitik: detail.series.length, berkas: null, sha256: null };
  }
  const ref = detail?.seriesRef ?? null;
  if (ref && ref.berkas) {
    return { mode: "rujukan", nTitik: ref.nTitik ?? null, berkas: ref.berkas, sha256: ref.sha256 ?? null };
  }
  return { mode: "tidakAda", nTitik: null, berkas: null, sha256: null };
}

export type SeriPoint = NonNullable<Detail["series"]>[number];

export function seriGrafikData(series: SeriPoint[] | null | undefined): { km: number; hr: number | null; pace: number | null; elev: number | null }[] {
  return (series ?? [])
    .filter((p) => p.dist != null)
    .map((p) => ({
      km: Math.round(((p.dist ?? 0) / 1000) * 100) / 100,
      hr: p.hr ?? null,
      pace: p.speed != null && p.speed > 0.3 ? Math.round(((1000 / p.speed) / 60) * 100) / 100 : null,
      elev: p.elev ?? null,
    }));
}

export const KESIAPAN_ZONA_KATA: Record<string, string> = {
  Hijau: "Siap beraktivitas",
  Kuning: "Sedang — atur beban",
  Merah: "Pulih dulu",
};

export const KESIAPAN_KOMPONEN_META: { kunci: "hrv" | "rhr" | "respirasi" | "tidur" | "beban"; label: string; penjelasan: string }[] = [
  { kunci: "hrv", label: "Daya tahan malam (HRV)", penjelasan: "Variasi detak jantung saat tidur semalam dibanding kebiasaanmu — tanda utama seberapa pulih tubuhmu." },
  { kunci: "rhr", label: "Detak istirahat", penjelasan: "Detak jantung saat istirahat semalam dibanding kebiasaanmu — makin tinggi dari biasanya, makin besar beban tubuh." },
  { kunci: "tidur", label: "Tidur", penjelasan: "Lama tidur semalam dibanding kebutuhan tidurmu, dikurangi pengaruh hutang tidur 7 hari." },
  { kunci: "beban", label: "Beban latihan", penjelasan: "Seberapa seimbang beban latihanmu belakangan ini dibanding kebiasaanmu." },
  { kunci: "respirasi", label: "Napas", penjelasan: "Kecepatan napas saat tidur semalam dibanding kebiasaanmu." },
];

export const KESIAPAN_KOMPONEN_LABEL: Record<string, string> = {
  hrv: "Daya tahan malam (HRV)", rhr: "Detak istirahat", respirasi: "Napas", tidur: "Tidur", beban: "Beban latihan",
};

export interface KesiapanKomponenVM {
  kunci: string; label: string; penjelasan: string;
  skorTeks: string | null; bobotPersen: number | null; detailTeks: string | null;
}

export interface KesiapanVM {
  tampil: boolean; aktif: boolean;
  skor: number | null; zonaKata: string | null; zonaKelas: "hijau" | "kuning" | "merah" | null;
  alasan: string | null; arahAktivitas: string | null;
  komponen: KesiapanKomponenVM[];
  batasAktif: boolean; batasTeks: string | null;
  // SI-19(c): label sebab zona persis blok (null pada blok lama).
  labelSebabZona: string | null;
  keyakinanTeks: string | null; catatan: string | null;
  belumCukupTeks: string | null; komponenHilangTeks: string | null;
}

export function kesiapanKomponenDetail(kunci: string, k: KesiapanKomponen): string | null {
  const potongan: string[] = [];
  if (kunci === "tidur") {
    if (k.aktualJam != null) potongan.push(`tidur ${fmtDes1Id(k.aktualJam)} jam`);
    if (k.kebutuhanJam != null) potongan.push(`kebutuhan ${fmtDes1Id(k.kebutuhanJam)} jam`);
    if (k.utang7HariJam != null) potongan.push(`hutang 7 hari ${fmtDes1Id(k.utang7HariJam)} jam`);
  } else if (kunci === "beban") {
    if (k.acwr != null) potongan.push(`perbandingan beban latihan ${fmtDes1Id(k.acwr)}`);
  } else {
    if (k.nilai != null) potongan.push(`semalam ${fmtAngkaAwam(k.nilai)}`);
    if (k.baseline != null) potongan.push(`biasanya ${fmtAngkaAwam(k.baseline)}`);
    if (k.n != null) potongan.push(`dari ${Math.round(k.n)} malam yang tercatat`);
  }
  return potongan.length ? potongan.join(" · ") : null;
}

export function kesiapanView(block: Kesiapan | null | undefined): KesiapanVM {
  const kosong: KesiapanVM = {
    tampil: false, aktif: false, skor: null, zonaKata: null, zonaKelas: null,
    alasan: null, arahAktivitas: null, komponen: [], batasAktif: false,
    batasTeks: null, labelSebabZona: null, keyakinanTeks: null, catatan: null,
    belumCukupTeks: null, komponenHilangTeks: null,
  };
  if (!block) return kosong;
  const aktif = block.status === "aktif" && block.skor != null;
  const zonaKelas = block.zona === "Hijau" ? "hijau" : block.zona === "Kuning" ? "kuning" : block.zona === "Merah" ? "merah" : null;
  const komponen: KesiapanKomponenVM[] = [];
  if (block.komponen) {
    for (const meta of KESIAPAN_KOMPONEN_META) {
      const k = block.komponen[meta.kunci];
      if (!k) continue;
      const bobot = block.bobotDipakai?.[meta.kunci];
      komponen.push({
        kunci: meta.kunci,
        label: meta.label,
        penjelasan: meta.penjelasan,
        skorTeks: k.skor != null ? fmtAngkaAwam(Math.round(k.skor)) : null,
        bobotPersen: bobot != null ? Math.round(bobot * 100) : null,
        detailTeks: kesiapanKomponenDetail(meta.kunci, k),
      });
    }
  }
  const hilang = (block.komponenHilang ?? []).map((k) => KESIAPAN_KOMPONEN_LABEL[k] ?? k);
  return {
    tampil: true,
    aktif,
    skor: aktif ? Math.round(block.skor as number) : null,
    zonaKata: aktif && block.zona ? (KESIAPAN_ZONA_KATA[block.zona] ?? block.zona) : null,
    zonaKelas: aktif ? zonaKelas : null,
    alasan: block.alasan ?? null,
    arahAktivitas: block.arahAktivitas ?? null,
    komponen,
    batasAktif: block.batasMaks?.aktif === true,
    batasTeks: block.batasMaks?.aktif === true && block.batasMaks?.alasan
      ? `Skor ditahan rendah (maksimal 33) karena ${block.batasMaks.alasan}.`
      : null,
    labelSebabZona: aktif && block.labelSebabZona ? block.labelSebabZona : null,
    keyakinanTeks: labelKeyakinanAwam(block.labelKeyakinan),
    catatan: block.catatan ?? null,
    belumCukupTeks: !aktif ? (block.catatan ?? null) : null,
    komponenHilangTeks: !aktif && hilang.length ? `Yang belum cukup data: ${hilang.join(", ")}.` : null,
  };
}

export interface BebanLatihanVM {
  tampil: boolean;
  trimpHariIniTeks: string | null;
  tsbTeks: string | null; formKata: string | null;
  atlTeks: string | null; ctlTeks: string | null;
  acwrTeks: string | null; acwrMetode: string | null; acwrLabel: string | null;
  seri: { tanggal: string; label: string; trimp: number }[];
  fokus: { rendahTeks: string | null; tinggiTeks: string | null; anaerobikTeks: string | null; metode: string | null } | null;
  sesiTanpaHRJumlah: number; sesiTanpaHRIds: number[];
  catatan: string | null;
}

export function bebanLatihanView(block: BebanLatihan | null | undefined): BebanLatihanVM {
  const kosong: BebanLatihanVM = {
    tampil: false, trimpHariIniTeks: null, tsbTeks: null, formKata: null,
    atlTeks: null, ctlTeks: null, acwrTeks: null, acwrMetode: null, acwrLabel: null,
    seri: [], fokus: null, sesiTanpaHRJumlah: 0, sesiTanpaHRIds: [], catatan: null,
  };
  if (!block) return kosong;
  const tsb = block.tsb ?? null;
  const formKata = tsb == null ? null : tsb > 0 ? "Segar" : tsb < 0 ? "Lelah menumpuk" : "Seimbang";
  const fokusBlok = block.fokusBeban4Minggu ?? null;
  return {
    tampil: true,
    trimpHariIniTeks: block.trimpHariIni != null ? fmtAngkaAwam(block.trimpHariIni) : null,
    tsbTeks: tsb != null ? fmtAngkaAwam(tsb) : null,
    formKata,
    atlTeks: block.atl != null ? fmtAngkaAwam(block.atl) : null,
    ctlTeks: block.ctl != null ? fmtAngkaAwam(block.ctl) : null,
    acwrTeks: block.acwr != null ? fmtDes1Id(block.acwr) : null,
    acwrMetode: block.acwrMetode ?? null,
    acwrLabel: block.acwrLabel ?? null,
    seri: (block.seri28Hari ?? [])
      .filter((s): s is { tanggal: string; trimp: number } => s.tanggal != null && s.trimp != null)
      .map((s) => ({ tanggal: s.tanggal, label: fmtTanggalId(s.tanggal), trimp: s.trimp })),
    fokus: fokusBlok ? {
      rendahTeks: fokusBlok.aerobikRendahMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.aerobikRendahMenit))} menit` : null,
      tinggiTeks: fokusBlok.aerobikTinggiMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.aerobikTinggiMenit))} menit` : null,
      anaerobikTeks: fokusBlok.anaerobikMenit != null ? `${fmtAngkaAwam(Math.round(fokusBlok.anaerobikMenit))} menit` : null,
      metode: fokusBlok.metode ?? null,
    } : null,
    sesiTanpaHRJumlah: (block.sesiTanpaHR ?? []).length,
    sesiTanpaHRIds: block.sesiTanpaHR ?? [],
    catatan: block.catatan ?? null,
  };
}

export interface PelatihTidurVM {
  tampil: boolean;
  targetJam: string | null;
  kebutuhanTeks: string | null;
  rincian: { label: string; nilai: string }[];
  utangLabel: string | null; utangJamTeks: string | null;
  jalurBertahapJam: string | null; jamBangun: string | null;
  konsistensi: { skorTeks: string | null; mulaiTeks: string | null; bangunTeks: string | null; nMalam: number | null } | null;
  nadir: { jam: string | null; bpmTeks: string | null } | null;
  midpoint: { jam: string | null; simpanganTeks: string | null } | null;
  recharge: { poinPerJamTeks: string | null; chargedTeks: string | null; durasiTeks: string | null } | null;
  keyakinanTeks: string | null;
  catatan: string | null;
}

export function pelatihTidurView(block: PelatihTidur | null | undefined): PelatihTidurVM {
  const kosong: PelatihTidurVM = {
    tampil: false, targetJam: null, kebutuhanTeks: null, rincian: [],
    utangLabel: null, utangJamTeks: null, jalurBertahapJam: null, jamBangun: null,
    konsistensi: null, nadir: null, midpoint: null, recharge: null,
    keyakinanTeks: null, catatan: null,
  };
  if (!block) return kosong;
  const keb = block.kebutuhanMalamIni ?? null;
  const rincian: { label: string; nilai: string }[] = [];
  if (keb) {
    if (keb.dasarJam != null) rincian.push({ label: "Kebutuhan dasar", nilai: `${fmtAngkaAwam(keb.dasarJam)} jam` });
    if (keb.penyesuaianBebanMenit != null) rincian.push({ label: "Penyesuaian beban latihan", nilai: `+${fmtAngkaAwam(Math.round(keb.penyesuaianBebanMenit))} menit` });
    if (keb.pelunasanUtangMenit != null) rincian.push({ label: "Pelunasan utang tidur", nilai: `+${fmtAngkaAwam(Math.round(keb.pelunasanUtangMenit))} menit` });
    if (keb.totalJam != null) rincian.push({ label: "Total kebutuhan malam ini", nilai: `${fmtAngkaAwam(keb.totalJam)} jam` });
  }
  const kon = block.konsistensi ?? null;
  const nad = block.hrNadir ?? null;
  const mid = block.midpoint ?? null;
  const rec = block.rechargeRate ?? null;
  return {
    tampil: true,
    targetJam: block.jamTidurTarget ?? null,
    kebutuhanTeks: keb?.totalJam != null ? `${fmtAngkaAwam(keb.totalJam)} jam` : null,
    rincian,
    utangLabel: block.utang7Hari?.label ?? null,
    utangJamTeks: block.utang7Hari?.jam != null ? `${fmtDes1Id(block.utang7Hari.jam)} jam` : null,
    jalurBertahapJam: block.jamTidurBertahap ?? null,
    jamBangun: block.jamBangunRencana ?? null,
    konsistensi: kon ? {
      skorTeks: kon.skor != null ? fmtAngkaAwam(Math.round(kon.skor)) : null,
      mulaiTeks: kon.sdMulaiMenit != null ? `jam mulai tidur rata-rata meleset ${fmtAngkaAwam(Math.round(kon.sdMulaiMenit))} menit` : null,
      bangunTeks: kon.sdBangunMenit != null ? `jam bangun rata-rata meleset ${fmtAngkaAwam(Math.round(kon.sdBangunMenit))} menit` : null,
      nMalam: kon.nMalam != null ? Math.round(kon.nMalam) : null,
    } : null,
    nadir: nad ? { jam: nad.jam ?? null, bpmTeks: nad.bpm != null ? `${Math.round(nad.bpm)} kali per menit` : null } : null,
    midpoint: mid ? {
      jam: mid.jam ?? null,
      simpanganTeks: mid.simpanganMenit != null ? `rata-rata meleset ${fmtAngkaAwam(Math.round(mid.simpanganMenit))} menit dari biasanya` : null,
    } : null,
    recharge: rec ? {
      poinPerJamTeks: rec.poinPerJam != null ? `${fmtDes1Id(rec.poinPerJam)} poin per jam` : null,
      chargedTeks: rec.chargedPoin != null ? `${fmtAngkaAwam(Math.round(rec.chargedPoin))} poin terisi` : null,
      durasiTeks: rec.durasiTidurJam != null ? `dari ${fmtDes1Id(rec.durasiTidurJam)} jam tidur` : null,
    } : null,
    keyakinanTeks: labelKeyakinanAwam(block.labelKeyakinan),
    catatan: block.catatan ?? null,
  };
}

export interface BriefMalamVM {
  tampil: boolean; judul: string | null;
  baris: { teks: string; sumber: string | null }[];
  targetTidur: { jam: string; sumber: string | null; bertahapJam: string | null } | null;
  persiapan: { teks: string; sumber: string | null; tanggalTeks: string | null } | null;
  catatanBahasa: string | null;
}

export function briefMalamView(block: BriefMalam | null | undefined): BriefMalamVM {
  const kosong: BriefMalamVM = { tampil: false, judul: null, baris: [], targetTidur: null, persiapan: null, catatanBahasa: null };
  if (!block) return kosong;
  const baris = (block.baris ?? [])
    .filter((b): b is { teks: string; sumber: string | null } => b.teks != null)
    .map((b) => ({ teks: b.teks, sumber: b.sumber ?? null }));
  const tt = block.targetTidur ?? null;
  const pb = block.persiapanBesok ?? null;
  return {
    tampil: true,
    judul: block.judul ?? "Brief malam",
    baris,
    targetTidur: tt?.jam ? { jam: tt.jam, sumber: tt.sumber ?? null, bertahapJam: tt.jamTidurBertahap ?? null } : null,
    persiapan: pb?.teks ? { teks: pb.teks, sumber: pb.sumber ?? null, tanggalTeks: pb.tanggal ? fmtTanggalId(pb.tanggal) : null } : null,
    catatanBahasa: block.catatanBahasa ?? null,
  };
}

export interface KonteksHidupVM {
  tampil: boolean;
  saranTag: string[];
  kandidatTeks: string | null;
  sinyal: string[];
  catatan: string | null;
}
