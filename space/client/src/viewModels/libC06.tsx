// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 6 dari 38; perilaku identik, hanya struktur berkas.
import type { Dash } from "./libC01";
import { ANALISIS_BELUM_CUKUP_TEKS, ANALISIS_MECHANISME_TEKS, formatTanggalDalamTeks } from "./libC05";
import type { AnalisisAktivitas, AnalisisAktivitasVM, AnalisisBarisVM } from "./libC05";
import { fmtDes1Id } from "../components/libC12";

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
    if (malam.tidurJam != null) potongan.push(`tidur ${fmtDes1Id(malam.tidurJam)} jam`);
    if (malam.hrv != null) potongan.push(`HRV ${Math.round(malam.hrv)}`);
    if (potongan.length) malamTeks = `Malam sesudahnya: ${potongan.join(" · ")}`;
  }
  const rk = fakta?.ringkasan ?? null;
  const ringkasanBaris: AnalisisBarisVM[] = [];
  if (rk) {
    if (rk.durasiMenit != null) ringkasanBaris.push({ label: "Durasi", value: `${Math.round(rk.durasiMenit)} menit` });
    if (rk.jarakKm != null) ringkasanBaris.push({ label: "Jarak", value: `${fmtDes1Id(rk.jarakKm)} km` });
    if (rk.detakRata != null) ringkasanBaris.push({ label: "Detak rata-rata", value: `${Math.round(rk.detakRata)} kali per menit` });
    if (rk.detakMaks != null) ringkasanBaris.push({ label: "Detak maksimum", value: `${Math.round(rk.detakMaks)} kali per menit` });
    if (rk.kalori != null) ringkasanBaris.push({ label: "Kalori", value: `${Math.round(rk.kalori).toLocaleString("id-ID")} kkal` });
    if (rk.beban != null) ringkasanBaris.push({ label: "Beban aktivitas", value: fmtDes1Id(rk.beban) });
  }
  const perbandinganBaris: AnalisisBarisVM[] = [];
  const rekorTeks: string[] = [];
  if (pb) {
    if (pb.nilaiTengahDurasiMenit != null) perbandinganBaris.push({ label: "Durasi biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDurasiMenit)} menit` });
    if (pb.nilaiTengahBeban != null) perbandinganBaris.push({ label: "Beban biasanya (sejenis)", value: fmtDes1Id(pb.nilaiTengahBeban) });
    if (pb.nilaiTengahDetakRata != null) perbandinganBaris.push({ label: "Detak rata-rata biasanya (sejenis)", value: `${Math.round(pb.nilaiTengahDetakRata)} kali per menit` });
    if (pb.selisihDurasiPersen != null) perbandinganBaris.push({ label: "Selisih durasi dari biasanya", value: `${pb.selisihDurasiPersen > 0 ? "+" : ""}${fmtDes1Id(pb.selisihDurasiPersen)}%` });
    if (pb.rekorDurasi) rekorTeks.push("Durasi terlama untuk jenis ini sejauh ini");
    if (pb.rekorBeban) rekorTeks.push("Beban terberat untuk jenis ini sejauh ini");
    if (pb.pertamaSejenis) rekorTeks.push("Aktivitas sejenis pertama yang tercatat");
  }
  const zona = fakta?.zonaDetak ?? null;
  const zonaBaris = zona
    ? zona.zona.filter((z) => z.persen != null).map((z) => ({ label: z.label ?? "", persenTeks: `${fmtDes1Id(z.persen)}%` }))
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

export type PhysicalStrain = NonNullable<Dash["physicalStrainNeuralRecovery"]>;

export type StrainDay = PhysicalStrain["days"][number];

export type AmbientStrain = NonNullable<Dash["ambientStrain"]>;

export type AmbientCell = AmbientStrain["cells"][number];

export type AmbientStatus = AmbientCell["status"];

export type SportsSummary = NonNullable<Dash["sportsSummary7d"]>;

export const MONTH_SHORT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function fmtTanggalId(date: string): string {
  const [y = "", m = "1", d = "1"] = date.split("-");
  const mi = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${MONTH_SHORT_ID[mi] ?? ""} ${y}`;
}

export function fmtTanggalSingkatId(date: string): string {
  const [, m = "1", d = "1"] = date.split("-");
  const mi = Math.max(0, Math.min(11, Number(m) - 1));
  return `${Number(d)} ${MONTH_SHORT_ID[mi] ?? ""}`;
}

export function fmtAcwrId(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const STRAIN_QUADRANTS = [
  { id: "PRIMED", label: "Primed", bg: "rgba(52,211,153,0.10)", color: "#34D399" },
  { id: "MECHANICAL_FATIGUE", label: "Mechanical Fatigue", bg: "rgba(56,189,248,0.10)", color: "#38BDF8" },
  { id: "NEURAL_DRAG", label: "Neural Drag", bg: "rgba(129,140,248,0.12)", color: "#818CF8" },
  { id: "REDLINE", label: "Redline", bg: "rgba(251,113,133,0.10)", color: "#FB7185" },
] as const;

export type StrainQuadrant = (typeof STRAIN_QUADRANTS)[number];

// Padanan awam label kuadran (mandat user 2026-12-02): nama label
// TERKUNCI (dibuktikan AG21) TIDAK diganti — legenda di kartu
// menjelaskan artinya dalam bahasa sehari-hari, dan bahasaAwamTeks
// menyisipkan padanan yang sama dalam kurung bila labelnya muncul
// di teks bebas pipeline (mis. kalimat wawasan olahraga).
export const STRAIN_QUADRANT_GLOSS: Record<string, string> = {
  PRIMED: "tubuh segar, siap beraktivitas",
  MECHANICAL_FATIGUE: "otot lelah karena beban berat, pemulihan masih baik",
  NEURAL_DRAG: "pemulihan tertinggal meski beban ringan",
  REDLINE: "beban berat dan pemulihan rendah — perlu istirahat",
};

export function strainQuadrantColor(quadrant: string | null | undefined, quadrantLabel: string | null | undefined): string {
  const q = STRAIN_QUADRANTS.find((s) => s.id === quadrant) ?? STRAIN_QUADRANTS.find((s) => s.label === quadrantLabel);
  return q ? q.color : "#94a3b8";
}

export const STRAIN_R_HIST = 3;

export const STRAIN_R_TODAY = 4.5;

export const STRAIN_LABEL_DY_ABOVE = -4;

export const STRAIN_LABEL_DY_BELOW = 6.5;

export interface StrainPointVM {
  date: string;
  cx: number;
  cy: number;
  r: number;
  opacity: number;
  isToday: boolean;
  color: string;
  label: string;
  labelBelow: boolean;
  labelDy: number;
}

export interface StrainCardVM {
  quadrants: readonly StrainQuadrant[];
  points: StrainPointVM[];
  polyline: string;
  metaLeft: string | null;
  metaRight: string | null;
  aiPrescription: string | null;
  // Gelombang 4 butir 3: keterangan cakupan label beban + hari parsial
  // kronis untuk expander.
  cakupanTeks: string | null;
  hariParsialKronis: number | null;
}

export const STRAIN_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function strainTglSingkat(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const bln = STRAIN_BULAN_SINGKAT[Number(iso.slice(5, 7)) - 1] ?? "";
  return `${Number(iso.slice(8, 10))} ${bln}`;
}

export function strainCakupanTeks(block: PhysicalStrain): string | null {
  const c = block.cakupanLabel;
  if (!c?.dari || !c?.sampai) return null;
  const dari = strainTglSingkat(c.dari);
  const sampai = strainTglSingkat(c.sampai);
  if (!dari || !sampai) return null;
  // Rentang dalam bulan yang sama: "17 Nov–1 Des" hanya bila bulan
  // berbeda; bulan sama -> "17–30 Nov". Contoh terbit: 17 Nov–1 Des.
  const sampaiTeks = c.dari.slice(0, 7) === c.sampai.slice(0, 7)
    ? String(Number(c.sampai.slice(8, 10)))
    : sampai;
  return `Label beban dihitung dari data ${dari.split(" ")[0]}${c.dari.slice(0, 7) === c.sampai.slice(0, 7) ? "" : ` ${dari.split(" ")[1]}`}–${sampaiTeks}${c.dari.slice(0, 7) === c.sampai.slice(0, 7) ? ` ${sampai.split(" ")[1]}` : ""} (${c.nHariValid ?? "—"} hari)`;
}

// Aturan anti-tabrakan label: label di BAWAH titik bila y > 0,78 atau
// titik dekat salah satu label sudut kuadran (zona sudut 0,28), selain
// itu di atas titik. Label membawa halo warna dasar kartu (di komponen).
export function strainLabelBelow(x: number, y: number): boolean {
  if (y > 0.78) return true;
  const nearX = x <= 0.28 || x >= 0.72;
  const nearY = y <= 0.28 || y >= 0.72;
  return nearX && nearY;
}

export function strainCardView(block: PhysicalStrain | null | undefined): StrainCardVM | null {
  if (!block) return null;
  const today = block.today ?? null;
  // HANYA hari valid yang diplot (1..7 titik) — hari invalid (valid =
  // false) tidak pernah digambar, dan tidak ada titik (0,0) rekaan.
  const validDays = (block.days ?? []).filter(
    (d): d is StrainDay & { x: number; y: number } => d.valid === true && d.x != null && d.y != null && Number.isFinite(d.x) && Number.isFinite(d.y),
  );
  let plotted: (StrainDay & { x: number; y: number })[] = validDays;
  if (today && today.x != null && today.y != null && !validDays.some((d) => d.date === today.date)) {
    plotted = [...validDays, { date: today.date, x: today.x, y: today.y, quadrant: today.quadrant, quadrantLabel: today.quadrantLabel, valid: true }];
  }
  const historical = plotted.filter((d) => d.date !== today?.date);
  const points: StrainPointVM[] = plotted.map((d) => {
    const isToday = today != null && d.date === today.date;
    const hi = historical.indexOf(d);
    const opacity = isToday
      ? 1
      : historical.length <= 1
        ? 0.75
        : 0.3 + (0.45 * hi) / (historical.length - 1);
    const below = strainLabelBelow(d.x, d.y);
    return {
      date: d.date,
      cx: d.x * 100,
      cy: (1 - d.y) * 100,
      r: isToday ? STRAIN_R_TODAY : STRAIN_R_HIST,
      opacity,
      isToday,
      color: strainQuadrantColor(d.quadrant, d.quadrantLabel),
      label: isToday ? fmtTanggalSingkatId(d.date) : String(Number(d.date.slice(8, 10))),
      labelBelow: below,
      labelDy: below ? STRAIN_LABEL_DY_BELOW : STRAIN_LABEL_DY_ABOVE,
    };
  });
  return {
    quadrants: STRAIN_QUADRANTS,
    points,
    polyline: points.map((p) => `${p.cx},${p.cy}`).join(" "),
    metaLeft: today ? `${fmtTanggalId(today.date)} (Today)` : null,
    metaRight: today
      // R3 Gelombang 2 (keputusan user 2026-12-02): segmen "Sleep Debt
      // {x}h" DIHAPUS dari metadata strain — baris hanya menyisakan
      // kuadran + Beban latihan (bahasa awam untuk ACWR, mandat user
      // 2026-12-02). Satu-satunya angka hutang tidur di dashboard
      // adalah saldo peluruhan F03 di kartu "Tidur — Keteraturan &
      // Hutang". Field sleepDebtHours tetap ada di payload, tidak
      // ditampilkan di sini.
      // Gelombang 4 butir 3: acwr null -> tampilkan acwrLabel
      // ("belum cukup data") sebagai teks — BUKAN angka 1,0 dan
      // BUKAN zona "seimbang" (kontrak AG21 hanya berlaku saat
      // acwr ada).
      ? (today.acwr ?? block.acwr) != null
        ? `${today.quadrantLabel ?? "—"} • Beban latihan ${fmtAcwrId(today.acwr ?? block.acwr)}`
        : `${today.quadrantLabel ?? "—"} • ${block.acwrLabel ?? "belum cukup data"}`
      : null,
    aiPrescription: block.aiPrescription ?? null,
    cakupanTeks: strainCakupanTeks(block),
    hariParsialKronis: block.info?.hariParsialKronis ?? null,
  };
}

// Beban di luar olahraga (Gelombang 3, SPEC_UI_GELOMBANG3): kartu
// ramping dari blok ambientStrain cara-baru-1. UI TIDAK menghitung
// ulang apa pun — semua angka & teks berasal dari blok pipeline.
// Warna selalu berarti DIBANDING KEBIASAAN SENDIRI pada bagian hari
// yang sama; waktu tak teramati = tidak diketahui (abu-abu jujur,
// tanpa warna beban). Blok malam BUKAN baris grid dan TANPA warna
// beban. Salinan identik di klien; dibuktikan tes AG22.
export const AMBIENT_STATUS_META: Record<AmbientStatus, { label: string; color: string }> = {
  ringan: { label: "Ringan", color: "#65a30d" },
  sedang: { label: "Sedang", color: "#d97706" },
  berat: { label: "Berat", color: "#e11d48" },
  tidak_diketahui: { label: "Tidak diketahui", color: "#64748b" },
  kemungkinan_tidak_dipakai: { label: "Kemungkinan tidak dipakai", color: "#64748b" },
  excluded: { label: "Hari latihan", color: "#64748b" },
  future: { label: "Belum terjadi", color: "#64748b" },
};

export function ambientStatusMeta(status: AmbientStatus): { label: string; color: string } {
  return AMBIENT_STATUS_META[status] ?? AMBIENT_STATUS_META.tidak_diketahui;
}

export function ambientCellKey(c: { date: string; block: string }): string {
  return `${c.date}|${c.block}`;
}

export function ambientCellOf(block: AmbientStrain | null | undefined, weekday: number, blockId: string): AmbientCell | null {
  return block?.cells.find((c) => c.weekday === weekday && c.block === blockId) ?? null;
}

// Seleksi sel bawaan (D130-G, brief perbaikan Space audit total
// 2026-12-03): mengikuti jangkar pipeline PERSIS — dilarang logika
// seleksi lokal (sel terberat / sel berwarna pertama / sel hari ini).
// (1) defaultCell.date hadir (kontrak baru): sel pada date+block itu
// persis. (2) defaultCell tanpa date (snapshot lama): padankan
// {weekday, block} HANYA di dalam minggu blok ini, utamakan tanggal
// dinilai (ringkasanTarget.date) bila weekday-nya cocok. (3)
// defaultCell null: sel pertama pada ringkasanTarget.date. Sisa
// jalan terakhir (blok tanpa jangkar sama sekali) mempertahankan
// perilaku lama: sel non-future pertama.
export function ambientDefaultCell(block: AmbientStrain | null | undefined): AmbientCell | null {
  if (!block) return null;
  const dc = block.defaultCell;
  const ringDate = block.ringkasanTarget?.date ?? null;
  if (dc) {
    if (dc.date) {
      const cell = block.cells.find((c) => c.date === dc.date && c.block === dc.block) ?? null;
      if (cell) return cell;
    } else {
      const kandidat = block.cells.filter((c) => c.weekday === dc.weekday && c.block === dc.block);
      const cell = (ringDate ? kandidat.find((c) => c.date === ringDate) : undefined) ?? ambientCellOf(block, dc.weekday, dc.block);
      if (cell && cell.status !== "future") return cell;
    }
  } else if (ringDate) {
    const cell = block.cells.find((c) => c.date === ringDate) ?? null;
    if (cell) return cell;
  }
  return block.cells.find((c) => c.status !== "future") ?? null;
}

// Format durasi Indonesia dari menit: 182 -> "3 jam 2 menit";
// 45 -> "45 menit"; 120 -> "2 jam".
export function fmtDurasiMenitPanjangId(menit: number | null | undefined): string {
  if (menit == null || !Number.isFinite(menit)) return "—";
  const m = Math.round(menit);
  const j = Math.floor(m / 60);
  const sisa = m % 60;
  if (j > 0 && sisa > 0) return `${j} jam ${sisa} menit`;
  if (j > 0) return `${j} jam`;
  return `${sisa} menit`;
}

// Total menit satu bagian hari dari rentangnya ("06:00–11:00" -> 300).
// Dipakai HANYA untuk baris cakupan detail sel ("dari {total} menit
// bagian ini") — total dihitung dari rentang blok terbit, bukan dari
// data mentah.
export function ambientBlockTotalMenit(range: string | null | undefined): number | null {
  if (!range) return null;
  const m = range.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const a = Number(m[1]) * 60 + Number(m[2]);
  const b = Number(m[3]) * 60 + Number(m[4]);
  return b > a ? b - a : null;
}
