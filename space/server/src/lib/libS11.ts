// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 11 dari 27; perilaku identik, hanya struktur berkas.
import { monthlyAggregateV7Shape } from "./leaf";
import { aiGuardrailsShape } from "./leaf";
import { healthRecordDraftShape } from "./leaf";
import { healthRecordRequestShape } from "./leaf";
import { z } from "@hatch/space-sdk";






import type { PhysicalStrain } from "./libS04";




export type MonthlyAggregate = z.infer<typeof monthlyAggregateV7Shape>;







export type AiGuardrails = z.infer<typeof aiGuardrailsShape>;





export type HealthRecordDraft = z.infer<typeof healthRecordDraftShape>;



export type HealthRecordRequest = z.infer<typeof healthRecordRequestShape>;

// Judul panel & label tombol konfirmasi WAJIB rekam medis (salinan
// identik di klien; dibuktikan tes AG27) — teks persis brief Step 0.10.
export const HEALTH_RECORD_PANEL_TITLE = "Catatan Medis";

export const HEALTH_RECORD_CONFIRM_LABEL = "Konfirmasi & Simpan ke Rekam Medis";

// Flag rekam medis → label + kelas chip berwarna (salinan identik di
// klien; dibuktikan tes AG27). Semantik: normal = emerald; tinggi =
// rose (bahaya tinggi); rendah & perhatian = amber; tak dikenal = slate.
// TIDAK ada emoji di label mana pun.
export const HEALTH_RECORD_FLAG_META: Record<string, { label: string; chipClass: string }> = {
  normal: { label: "Normal", chipClass: "bg-emerald-100 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-700" },
  tinggi: { label: "Tinggi", chipClass: "bg-rose-100 text-rose-800 ring-rose-300 dark:bg-rose-900/40 dark:text-rose-200 dark:ring-rose-700" },
  rendah: { label: "Rendah", chipClass: "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700" },
  perhatian: { label: "Perhatian", chipClass: "bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700" },
};

export function healthRecordFlagMeta(flag: string | null | undefined): { label: string; chipClass: string } {
  return (flag ? HEALTH_RECORD_FLAG_META[flag] : undefined) ?? { label: flag ?? "—", chipClass: "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600" };
}

// Flag dari nilai angka vs rentang rujukan — DIHITUNG KODE (parser teks
// lab & penyiapan permintaan memakai aturan yang sama): di atas maks →
// "tinggi"; di bawah min → "rendah"; di dalam rentang → "normal";
// tanpa rujukan yang bisa dibandingkan → "normal" (netral; pengguna
// meninjau draf sebelum konfirmasi).
export function healthRecordFlagOf(nilaiAngka: number | null, rujukanMin: number | null, rujukanMaks: number | null): string {
  if (nilaiAngka == null || !Number.isFinite(nilaiAngka)) return "normal";
  if (rujukanMaks != null && nilaiAngka > rujukanMaks) return "tinggi";
  if (rujukanMin != null && nilaiAngka < rujukanMin) return "rendah";
  return "normal";
}

// Tanggal kalender SUNGGUHAN (YYYY-MM-DD yang ada di kalender, bukan
// sekadar pola) — validasi ketat yang sama untuk draf & permintaan.
export function isRealCalendarDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y = 0, m = 0, d = 0] = s.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export interface HealthRecordRequestInput {
  type?: "tambah" | "hapus" | null;
  confirmed?: boolean | null;
  records?: {
    tanggal?: string | null;
    kategori?: string | null;
    parameter?: string | null;
    nilaiAngka?: number | null;
    nilaiTeks?: string | null;
    satuan?: string | null;
    rujukanMin?: number | null;
    rujukanMaks?: number | null;
    catatan?: string | null;
  }[] | null;
  recordId?: number | string | null;
}

export type PreparedHealthRecordRequest =
  | { ok: true; type: "tambah" | "hapus"; records: HealthRecordDraft[]; recordId: number | string | null }
  | { ok: false; error: string };

// Validasi + penyiapan permintaan rekam medis — FUNGSI MURNI yang
// dipakai action markHealthRecordRequest DAN dibuktikan tes AG27.
// ATURAN WAJIB (Step 0.10): tanpa confirmed === true permintaan DITOLAK
// — draf (manual maupun hasil tempel) TIDAK PERNAH tersimpan tanpa
// tombol konfirmasi eksplisit "Konfirmasi & Simpan ke Rekam Medis".
// type "tambah" juga menolak daftar records kosong; type "hapus" wajib
// membawa recordId rekaman terbit.
export function prepareHealthRecordRequest(input: HealthRecordRequestInput): PreparedHealthRecordRequest {
  if (input.confirmed !== true) {
    return { ok: false, error: "Permintaan rekam medis ditolak: konfirmasi eksplisit wajib — tekan tombol \"Konfirmasi & Simpan ke Rekam Medis\" pada kartu pratinjau untuk menyimpan draf ini." };
  }
  const type = input.type ?? "tambah";
  if (type === "hapus") {
    if (input.recordId == null || input.recordId === "") {
      return { ok: false, error: "Permintaan hapus rekam medis harus membawa id rekaman yang akan dihapus." };
    }
    return { ok: true, type, records: [], recordId: input.recordId };
  }
  const rows = input.records ?? [];
  if (rows.length === 0) {
    return { ok: false, error: "Permintaan rekam medis ditolak: daftar catatan kosong — isi atau buat draf dulu, tinjau di kartu pratinjau, lalu konfirmasi." };
  }
  const records: HealthRecordDraft[] = [];
  for (const [i, r] of rows.entries()) {
    const tanggal = (r.tanggal ?? "").trim();
    if (!isRealCalendarDate(tanggal)) {
      return { ok: false, error: `Baris ${i + 1}: tanggal "${r.tanggal ?? ""}" bukan tanggal kalender yang sah (format YYYY-MM-DD).` };
    }
    const parameter = (r.parameter ?? "").trim();
    if (!parameter) {
      return { ok: false, error: `Baris ${i + 1}: parameter tidak boleh kosong.` };
    }
    const nilaiAngka = r.nilaiAngka != null && Number.isFinite(r.nilaiAngka) ? r.nilaiAngka : null;
    const nilaiTeks = (r.nilaiTeks ?? "").trim() || null;
    if (nilaiAngka == null && nilaiTeks == null) {
      return { ok: false, error: `Baris ${i + 1} (${parameter}): isi nilai angka atau nilai teks hasil pemeriksaan.` };
    }
    const rujukanMin = r.rujukanMin != null && Number.isFinite(r.rujukanMin) ? r.rujukanMin : null;
    const rujukanMaks = r.rujukanMaks != null && Number.isFinite(r.rujukanMaks) ? r.rujukanMaks : null;
    records.push({
      tanggal,
      kategori: (r.kategori ?? "").trim() || null,
      parameter,
      nilaiAngka,
      nilaiTeks,
      satuan: (r.satuan ?? "").trim() || null,
      rujukanMin,
      rujukanMaks,
      flag: healthRecordFlagOf(nilaiAngka, rujukanMin, rujukanMaks),
      catatan: (r.catatan ?? "").trim() || null,
    });
  }
  return { ok: true, type, records, recordId: null };
}

// ---------- Step 0.10: parser deterministik teks lab tempel ----------
// Mengubah teks hasil lab yang ditempel pengguna menjadi baris DRAF
// terstruktur. MURNI & deterministik (tanpa model): pola per baris
// "Parameter: 123 satuan (rujukan a–b)", "Parameter 123 satuan",
// "Parameter: teks". Angka Bahasa Indonesia didukung (koma desimal
// "5,7"; titik ribuan "1.250"). Draf TIDAK PERNAH tersimpan dari sini —
// selalu lewat kartu pratinjau + konfirmasi (prepareHealthRecordRequest).
export function parseLabNumberToken(tok: string): number | null {
  const s = tok.trim();
  if (!s) return null;
  let norm: string;
  if (s.includes(",")) {
    norm = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    norm = s.replace(/\./g, "");
  } else {
    norm = s;
  }
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

export const LAB_NUMBER_RE = "-?\\d+(?:[.,]\\d+)?";

export function parseLabTextDraft(text: string, tanggalDefault: string): HealthRecordDraft[] {
  const out: HealthRecordDraft[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, " ").trim();
    if (line.length < 3) continue;
    // Pisahkan segmen rujukan dalam kurung: "(< 200)", "(70 - 110)",
    // "(rujukan: 3,5–5,5)" — segmen kurung terakhir yang memuat angka.
    let main = line;
    let rujukanMin: number | null = null;
    let rujukanMaks: number | null = null;
    const paren = line.match(/\(([^()]*)\)\s*$/);
    if (paren && /\d/.test(paren[1] ?? "")) {
      const seg = paren[1] ?? "";
      const range = seg.match(new RegExp(`(${LAB_NUMBER_RE})\\s*[-–]\\s*(${LAB_NUMBER_RE})`));
      const lt = seg.match(new RegExp(`<\\s*(${LAB_NUMBER_RE})`));
      const gt = seg.match(new RegExp(`>\\s*(${LAB_NUMBER_RE})`));
      if (range) {
        rujukanMin = parseLabNumberToken(range[1] ?? "");
        rujukanMaks = parseLabNumberToken(range[2] ?? "");
      } else if (lt) {
        rujukanMaks = parseLabNumberToken(lt[1] ?? "");
      } else if (gt) {
        rujukanMin = parseLabNumberToken(gt[1] ?? "");
      }
      if (range || lt || gt) main = line.slice(0, paren.index).trim();
    }
    // Pola utama: nama parameter, lalu nilai angka pertama, lalu satuan.
    const m = main.match(new RegExp(`^(.+?)\\s*[:=]?\\s+(${LAB_NUMBER_RE})\\s*([a-zA-Z%µμ/^][a-zA-Z0-9%µμ/^.]*)?`));
    if (m) {
      const parameter = (m[1] ?? "").replace(/[:=]\s*$/, "").trim();
      const nilaiAngka = parseLabNumberToken(m[2] ?? "");
      if (parameter && nilaiAngka != null && !/^\d+$/.test(parameter)) {
        out.push({
          tanggal: tanggalDefault,
          kategori: "Hasil Lab",
          parameter,
          nilaiAngka,
          nilaiTeks: null,
          satuan: (m[3] ?? "").trim() || null,
          rujukanMin,
          rujukanMaks,
          flag: healthRecordFlagOf(nilaiAngka, rujukanMin, rujukanMaks),
          catatan: null,
        });
        continue;
      }
    }
    // Pola nilai teks: "Parameter: Positif" (tanpa angka).
    const mt = main.match(/^(.+?)\s*[:=]\s*([A-Za-z][A-Za-z ]{1,40})$/);
    if (mt) {
      const parameter = (mt[1] ?? "").trim();
      const nilaiTeks = (mt[2] ?? "").trim();
      if (parameter && nilaiTeks && !/hasil|pemeriksaan|laboratorium|parameter/i.test(parameter)) {
        out.push({
          tanggal: tanggalDefault,
          kategori: "Hasil Lab",
          parameter,
          nilaiAngka: null,
          nilaiTeks,
          satuan: null,
          rujukanMin: null,
          rujukanMaks: null,
          flag: "normal",
          catatan: null,
        });
      }
    }
  }
  return out.slice(0, 50);
}

// ---------- Step 0.9b: view-model MURNI dua kartu baru ----------
// Salinan identik di klien; dibuktikan tes AG21/AG22. View-model hanya
// memetakan payload pipeline ke data render (posisi SVG, teks metadata,
// pilihan sel) — tidak ada statistik yang dihitung di sini.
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

export function fmtDesimal1Id(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Definisi 4 kuadran PERSIS brief Step 0.9b (warna latar & label) —
// satu-satunya definisi; kartu dan tes membaca dari sini.
export const STRAIN_QUADRANTS = [
  { id: "PRIMED", label: "Primed", bg: "rgba(52,211,153,0.10)", color: "#34D399" },
  { id: "MECHANICAL_FATIGUE", label: "Mechanical Fatigue", bg: "rgba(56,189,248,0.10)", color: "#38BDF8" },
  { id: "NEURAL_DRAG", label: "Neural Drag", bg: "rgba(129,140,248,0.12)", color: "#818CF8" },
  { id: "REDLINE", label: "Redline", bg: "rgba(251,113,133,0.10)", color: "#FB7185" },
] as const;

export type StrainQuadrant = (typeof STRAIN_QUADRANTS)[number];

export function strainQuadrantColor(quadrant: string | null | undefined, quadrantLabel: string | null | undefined): string {
  const q = STRAIN_QUADRANTS.find((s) => s.id === quadrant) ?? STRAIN_QUADRANTS.find((s) => s.label === quadrantLabel);
  return q ? q.color : "#94a3b8";
}

// Ruang koordinat kanvas kuadran: 100×100 (persen) — x dari blok
// (0..1) kiri→kanan, y dari blok bawah→atas sehingga cy SVG terbalik.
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
export { monthlyAggregateV7Shape } from "./leaf";
export { monthlyAggregatesShape } from "./leaf";
export { aiGuardrailsShape } from "./leaf";
export { healthRecordDraftShape } from "./leaf";
export { healthRecordRequestShape } from "./leaf";
export { aiGuardrailsLenient } from "./leaf";
export { monthlyAggregatesLenient } from "./leaf";
