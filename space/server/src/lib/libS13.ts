// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 13 dari 27; perilaku identik, hanya struktur berkas.







import type { Baselines } from "./libS03";
import type { LifeEvents, PhysicalStrain } from "./libS04";
import type { AmbientStrain, HealthRecords, SportsSummary } from "./libS10";
import type { AiGuardrails, MonthlyAggregate } from "./libS11";

import { pad2 } from "./libS24";

// Bentuk masukan buildAiChatContext: snapshot sebagaimana dipegang
// Space (dirakit askAi dari baris DB + blok diagnostics tersimpan;
// pada tes: fixture snapshot utuh). Index signature menoleransi field
// snapshot lain apa pun — field itu TIDAK dibaca dan TIDAK disalin.
export interface AiChatDayInput {
  date: string;
  steps?: number | null;
  stepGoal?: number | null;
  distanceMeters?: number | null;
  caloriesTotal?: number | null;
  restingHeartRate?: number | null;
  sleepSeconds?: number | null;
  sleepScore?: number | null;
  hrvLastNightAvg?: number | null;
  hrvWeeklyAvg?: number | null;
  stressAvg?: number | null;
  bodyBatteryMax?: number | null;
  bodyBatteryMin?: number | null;
  bodyBatteryLatest?: number | null;
  respirasiTidur?: number | null;
  respirasiBangun?: number | null;
  [key: string]: unknown;
}

export interface AiChatSnapshotInput {
  asOf?: string | null;
  generatedForDate?: string | null;
  days?: readonly AiChatDayInput[] | null;
  physicalStrainNeuralRecovery?: PhysicalStrain | null;
  sportsSummary7d?: SportsSummary | null;
  monthlyAggregates?: MonthlyAggregate[] | null;
  healthRecords?: HealthRecords | null;
  lifeEvents?: LifeEvents | null;
  aiGuardrails?: AiGuardrails | null;
  // Patch v0.10.2: indeks harian padat + blok yang dibaca detektor
  // kausalitas (baselines untuk ambang pemicu, ambientStrain untuk
  // status high_drain). Semua opsional — absen → konteks tanpa tabel &
  // detektor nonaktif secara anggun.
  dailyHistoryCompact?: string | null;
  baselines?: Baselines | null;
  ambientStrain?: AmbientStrain | null;
  [key: string]: unknown;
}

export interface AiChatHariIni {
  tanggal: string;
  langkah: number | null;
  targetLangkah: number | null;
  jarakKm: number | null;
  kaloriTotal: number | null;
  restingHeartRate: number | null;
  tidurJam: number | null;
  skorTidur: number | null;
  hrvSemalamMs: number | null;
  hrvRata7HariGarminMs: number | null;
  stresRata: number | null;
  bodyBatteryMaks: number | null;
  bodyBatteryMin: number | null;
  bodyBatteryTerakhir: number | null;
  respirasiTidur: number | null;
  respirasiBangun: number | null;
}

export interface AiChatRingkasan7Hari {
  jumlahHari: number;
  dariTanggal: string | null;
  sampaiTanggal: string | null;
  tidurJamRata2: number | null;
  tidurJamMin: number | null;
  tidurJamMaks: number | null;
  malamDiBawah6Jam: number;
  langkahRata2: number | null;
  restingHeartRateRata2: number | null;
  hrvRata2: number | null;
  stresRata2: number | null;
  bodyBatteryMaksRata2: number | null;
  malamTerbaik: { tanggal: string; tidurJam: number | null; skorTidur: number | null } | null;
  malamTerburuk: { tanggal: string; tidurJam: number | null; skorTidur: number | null } | null;
}

export interface AiChatStrainRecovery {
  acwr: number | null;
  sleepDebtHours: number | null;
  kuadranHariIni: string | null;
  kuadranLabelHariIni: string | null;
  subDiagnosis: string | null;
  subDiagnosisLabel: string | null;
  polaLintasan: string | null;
  polaLintasanLabel: string | null;
  resepAi: string | null;
}

export interface AiChatLifeEvents {
  // SI-72 (D167-G): field TERSTRUKTUR saja — teks asli entri (catatan)
  // TIDAK PERNAH masuk konteks chat baku (privasi + anggaran konteks);
  // id dibawa agar koreksi lewat chat menunjuk entri yang sama.
  events: { id: number | string; tanggal: string; tipe: string; label: string; nilaiAngka: number | null; jamMulai: string | null; jamSelesai: string | null; durasiMenit: number | null; statusKonfirmasi: string | null }[];
  tanggalSakitDikecualikan: string[];
}

// SI-72 (D167-G): lapisan ingatan konteks TERHITUNG untuk pertanyaan
// riwayat ("terakhir kali aku radang tenggorokan kapan", "berapa kali
// perjalanan bulan ini") — bentuk yang sama dengan bagian
// ingatanKonteks berkas konteks pipeline (chat_context.py): hanya
// tanggal + label/tipe terstruktur + jam/durasi terhitung kode +
// hitungan per tipe. Teks asli entri tidak ada di sini.
export interface AiChatIngatanKonteks {
  aturan: string;
  terbaru: { id: number | string; tanggal: string; tipe: string; label: string; nilaiAngka: number | null; jamMulai: string | null; jamSelesai: string | null; durasiMenit: number | null; statusKonfirmasi: string | null }[];
  hitunganPerTipe: Record<string, number>;
  terakhirPerTipe: Record<string, string>;
}

export const AI_INGATAN_KONTEKS_ATURAN = "Jawab pertanyaan riwayat konteks pengguna ('terakhir kali aku ... kapan', 'berapa kali ...') HANYA dari bagian ingatanKonteks ini — tanggal & label terstruktur di sini adalah satu-satunya sumbernya. Konteks yang tidak ada di bagian ini dijawab 'belum tercatat'. Jangan mengarang tanggal, label, atau jumlah yang tidak ada di sini.";

export interface AiChatContext {
  // Patch v0.10.2: bukti hasil deteksi kausalitas deterministik atas
  // pertanyaan pengguna — bila ada, SELALU key PERTAMA objek konteks
  // agar model langsung mengunci tanggal & kronologinya.
  matchedEvidence?: MatchedEvidence;
  asOf: string | null;
  generatedForDate: string | null;
  hariIni: AiChatHariIni | null;
  ringkasan7Hari: AiChatRingkasan7Hari | null;
  strainRecovery: AiChatStrainRecovery | null;
  sportsSummary7d: SportsSummary | null;
  monthlyAggregates: MonthlyAggregate[] | null;
  healthRecords: HealthRecords | null;
  lifeEvents: AiChatLifeEvents | null;
  // SI-72: hanya ADA sebagai key bila simpanan konteks berisi entri
  // (pola aiGuardrails) — simpanan kosong → konteks identik seperti
  // sebelum logger hidup.
  ingatanKonteks?: AiChatIngatanKonteks;
  // Patch v0.10.2: SELURUH indeks harian padat apa adanya (string
  // tabel pipe-delimited, hingga 365 hari) — pertanyaan tanggal/
  // ekstrem spesifik dijawab dari tabel ini, BUKAN dari skrip historis.
  dailyHistoryCompact: string | null;
  // HANYA ada sebagai key bila isUnhinged === false DAN blok
  // aiGuardrails tersimpan tidak null (mode Unhinged mengeluarkannya).
  aiGuardrails?: AiGuardrails;
}

export function roundNum(v: number | null | undefined, digits: number): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

// ---------- Patch v0.10.2: detektor kausalitas deterministik (pre-query) ----------
// extractQueryEvidence adalah fungsi MURNI, sinkron, dan deterministik
// (target < 5 ms): mem-parse pertanyaan Bahasa Indonesia untuk nama
// bulan, tanggal spesifik, metrik, angka target, dan kata kunci
// ekstrem/kausalitas; mengikatnya ke SATU tanggal kejadian konkret
// (tanggal ekstrem monthlyAggregates v0.10.2, atau pindai tabel padat);
// lalu menjalankan deteksi kausalitas heuristik atas jendela H-2, H-1,
// Hari-H terhadap baselines untuk 5 pemicu. Hasilnya (matchedEvidence,
// < 1,5 KB) ditempatkan PALING ATAS konteks chat oleh buildAiChatContext
// dan dirender klien sebagai kartu bukti instan. Salinan identik di
// klien (App.tsx) untuk jalur render sinkron tanpa round-trip server;
// versi server ini dipakai askAi + bundel Direct Gemini dan dibuktikan
// tes AG33. TANPA kecocokan → null (konteks & UI berperilaku seperti
// sebelumnya).
export const DAILY_HISTORY_HEADER = "TANGGAL|HRV|RHR|TIDUR_JAM|SKOR_TIDUR|STRES|OLAHRAGA|EVENT";

export interface CompactDayRow {
  date: string;
  hrv: number | null;
  rhr: number | null;
  tidurJam: number | null;
  skorTidur: number | null;
  stres: number | null;
  olahraga: string;
  event: string;
}

export function parseCompactNum(cell: string | undefined): number | null {
  if (cell == null) return null;
  const t = cell.trim().replace(",", ".");
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseDailyHistoryCompact(table: string | null | undefined): CompactDayRow[] {
  if (!table) return [];
  const rows: CompactDayRow[] = [];
  for (const rawLine of table.split("\n")) {
    const line = rawLine.trim();
    if (!line || line === DAILY_HISTORY_HEADER) continue;
    const cells = line.split("|");
    const date = (cells[0] ?? "").trim();
    if (cells.length < 8 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    rows.push({
      date,
      hrv: parseCompactNum(cells[1]),
      rhr: parseCompactNum(cells[2]),
      tidurJam: parseCompactNum(cells[3]),
      skorTidur: parseCompactNum(cells[4]),
      stres: parseCompactNum(cells[5]),
      olahraga: (cells[6] ?? "").trim(),
      event: (cells[7] ?? "").trim(),
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export type EvidenceMetric = "hrv" | "rhr" | "tidur" | "skorTidur" | "stres";

export const EVIDENCE_METRIC_LABEL: Record<EvidenceMetric, string> = {
  hrv: "HRV", rhr: "Resting HR", tidur: "Durasi Tidur", skorTidur: "Skor Tidur", stres: "Stres",
};

export const EVIDENCE_METRIC_BASELINE_KEY: Record<EvidenceMetric, string | null> = {
  hrv: "hrv", rhr: "rhr", tidur: "tidur", skorTidur: null, stres: "stres",
};

export function compactMetricValue(row: CompactDayRow, metric: EvidenceMetric): number | null {
  switch (metric) {
    case "hrv": return row.hrv;
    case "rhr": return row.rhr;
    case "tidur": return row.tidurJam;
    case "skorTidur": return row.skorTidur;
    case "stres": return row.stres;
  }
}

export function monthlyExtremeDate(entry: MonthlyAggregate, metric: EvidenceMetric, kind: "min" | "max"): string | null {
  switch (metric) {
    case "hrv": return (kind === "min" ? entry.hrvMinDate : entry.hrvMaxDate) ?? null;
    case "rhr": return (kind === "min" ? entry.rhrMinDate : entry.rhrMaxDate) ?? null;
    case "tidur": return (kind === "min" ? entry.sleepMinDate : entry.sleepMaxDate) ?? null;
    case "stres": return (kind === "min" ? entry.stressMinDate : entry.stressMaxDate) ?? null;
    case "skorTidur": return (kind === "min" ? entry.sleepScoreMinDate : entry.sleepScoreMaxDate) ?? null;
  }
}

export interface MatchedEvidenceTimelineEntry {
  label: "H-2" | "H-1" | "Hari-H";
  tanggal: string;
  tidurJam: number | null;
  skorTidur: number | null;
  olahraga: string;
  stres: number | null;
  hrv: number | null;
  rhr: number | null;
}

export interface MatchedEvidence {
  targetDate: string;
  metricSummary: {
    metric: EvidenceMetric;
    label: string;
    value: number | null;
    baselineRange: string | null;
  };
  detectedDrivers: string[];
  timeline3d: MatchedEvidenceTimelineEntry[];
  windowDates: string[];
}

export const EVIDENCE_MONTHS_ID: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
  juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
};

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(ms)) return dateStr;
  return new Date(ms + deltaDays * 86400000).toISOString().slice(0, 10);
}

// Durasi sesi terpanjang (menit) dari sel OLAHRAGA tabel padat (format
// kontrak pipeline: "Tennis 120m"; beberapa sesi dipisah ", ").
export function maxSessionMinutes(olahraga: string): number | null {
  let max: number | null = null;
  for (const m of olahraga.matchAll(/(\d+)\s*m\b/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && (max == null || n > max)) max = n;
  }
  return max;
}

export function extractQueryEvidence(userPrompt: string, snapshot: AiChatSnapshotInput): MatchedEvidence | null {
  const q = userPrompt.toLowerCase();
  // Metrik: hanya yang punya kolom di tabel padat yang bisa diikat ke
  // tanggal kejadian. langkah/acwr/mcu/lab adalah topik yang dikenali
  // brief, tetapi tidak punya kolom harian padat → tanpa bukti tanggal.
  let metricDetected: EvidenceMetric | null = null;
  if (q.includes("skor tidur") || q.includes("sleep score")) metricDetected = "skorTidur";
  else if (q.includes("hrv")) metricDetected = "hrv";
  else if (q.includes("rhr") || q.includes("resting heart") || q.includes("detak jantung istirahat")) metricDetected = "rhr";
  else if (q.includes("tidur") || q.includes("sleep")) metricDetected = "tidur";
  else if (q.includes("stres") || q.includes("stress")) metricDetected = "stres";
  if (!metricDetected) return null;
  const metric: EvidenceMetric = metricDetected;

  const rows = parseDailyHistoryCompact(snapshot.dailyHistoryCompact);
  if (!rows.length) return null;
  const rowByDate = new Map(rows.map((r) => [r.date, r]));

  // Bulan yang disebut (nama bulan Indonesia) → awalan YYYY-MM; tahun
  // eksplisit menang, selain itu tahun baris terbaru bulan itu.
  let monthPrefix: string | null = null;
  let monthNum: number | null = null;
  for (const [name, num] of Object.entries(EVIDENCE_MONTHS_ID)) {
    if (new RegExp(`\\b${name}\\b`).test(q)) { monthNum = num; break; }
  }
  if (monthNum != null) {
    const yearMatch = q.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      monthPrefix = `${yearMatch[1]}-${pad2(monthNum)}`;
    } else {
      const candidates = rows.filter((r) => Number(r.date.slice(5, 7)) === monthNum);
      if (candidates.length) monthPrefix = (candidates[candidates.length - 1]?.date ?? "").slice(0, 7);
    }
  }
  // Bulan disebut tetapi tabel tidak punya baris bulan itu (dan tahun
  // eksplisit pun tidak menolong) → tidak ada bukti untuk bulan itu;
  // JANGAN jatuh ke pemindaian seluruh tabel (akan mengikat bulan yang
  // salah).
  if (monthNum != null && !monthPrefix) return null;
  const scopeRows = monthPrefix ? rows.filter((r) => r.date.startsWith(monthPrefix)) : rows;

  let targetDate: string | null = null;
  // 1) Tanggal eksplisit: ISO atau "14 november [2026]".
  const iso = q.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) targetDate = `${iso[1]}-${iso[2]}-${iso[3]}`;
  if (!targetDate) {
    const dm = q.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b(?:\s+(20\d{2}))?/);
    if (dm) {
      const mon = EVIDENCE_MONTHS_ID[dm[2] ?? ""];
      const day = Number(dm[1]);
      if (mon && day >= 1 && day <= 31) {
        const year = dm[3] ?? (monthPrefix ? monthPrefix.slice(0, 4) : (rows[rows.length - 1]?.date ?? "2026").slice(0, 4));
        targetDate = `${year}-${pad2(mon)}-${pad2(day)}`;
      }
    }
  }
  // 2) Angka target persis (mis. "HRV 44") — nilai metrik yang sama di
  //    lingkup bulan (atau seluruh tabel bila bulan tak disebut).
  if (!targetDate) {
    const nums = [...q.matchAll(/\b(\d+(?:[.,]\d+)?)\b/g)]
      .map((m) => Number((m[1] ?? "").replace(",", ".")))
      .filter((n) => Number.isFinite(n) && n < 1900);
    for (const n of nums) {
      const hit = scopeRows.find((r) => compactMetricValue(r, metric) === n);
      if (hit) { targetDate = hit.date; break; }
    }
  }
  // 3) Kata kunci ekstrem/kausalitas → tanggal min/maks dari
  //    monthlyAggregates (field tanggal ekstrem v0.10.2) bila ada, atau
  //    pindai baris tabel pada lingkup yang sama.
  if (!targetDate) {
    const wantsMin = /terendah|terburuk|paling rendah|anjlok|minim/.test(q);
    const wantsMax = /tertinggi|terbaik|paling tinggi|maksim/.test(q);
    if (wantsMin || wantsMax) {
      const kind = wantsMin ? "min" : "max";
      if (monthPrefix) {
        const entry = (snapshot.monthlyAggregates ?? []).find((m) => m.month === monthPrefix);
        const d = entry ? monthlyExtremeDate(entry, metric, kind) : null;
        if (d && rowByDate.has(d)) targetDate = d;
      }
      if (!targetDate) {
        let best: CompactDayRow | null = null;
        let bestVal: number | null = null;
        for (const r of scopeRows) {
          const v = compactMetricValue(r, metric);
          if (v == null) continue;
          if (bestVal == null || (kind === "min" ? v < bestVal : v > bestVal)) { best = r; bestVal = v; }
        }
        if (best) targetDate = best.date;
      }
    }
  }
  if (!targetDate) return null;
  const targetRow = rowByDate.get(targetDate);
  if (!targetRow) return null;

  // Jendela kronologis H-3..H+1 (tanggal kalender; yang ada datanya).
  const windowDates: string[] = [];
  for (let d = -3; d <= 1; d++) {
    const ds = shiftDateStr(targetDate, d);
    if (rowByDate.has(ds)) windowDates.push(ds);
  }
  const dayAt = (delta: number): CompactDayRow | null => rowByDate.get(shiftDateStr(targetDate, delta)) ?? null;
  const h2 = dayAt(-2);
  const h1 = dayAt(-1);
  const h0 = targetRow;
  const window3: (CompactDayRow | null)[] = [h2, h1, h0];

  // --- Deteksi kausalitas heuristik atas H-2, H-1, Hari-H ---
  const drivers: string[] = [];
  const baselines = snapshot.baselines ?? null;
  // (1) Defisit Tidur: tidur < 6,0 jam ATAU skor tidur < 60.
  if (window3.some((r) => r && ((r.tidurJam != null && r.tidurJam < 6.0) || (r.skorTidur != null && r.skorTidur < 60)))) {
    drivers.push("Defisit Tidur");
  }
  // (2) Beban Latihan Tinggi: sesi > 75 menit ATAU sel Ambient
  //     high_drain pada tanggal itu.
  const highDrainDates = new Set((snapshot.ambientStrain?.cells ?? []).filter((c) => c.status === "berat").map((c) => c.date));
  if (window3.some((r) => r && ((maxSessionMinutes(r.olahraga) ?? 0) > 75 || highDrainDates.has(r.date)))) {
    drivers.push("Beban Latihan Tinggi");
  }
  // (3) Lonjakan Stres: stres harian > batas atas rentang normal
  //     baseline ATAU > 40.
  const stressUpper = baselines?.metrik?.stres?.rentangNormal?.[1] ?? null;
  if (window3.some((r) => r && r.stres != null && ((stressUpper != null && r.stres > stressUpper) || r.stres > 40))) {
    drivers.push("Lonjakan Stres");
  }
  // (4) Elevasi RHR: RHR Hari-H >= median baseline + 4 bpm.
  const rhrBaseline = baselines?.metrik?.rhr?.baseline ?? null;
  if (h0.rhr != null && rhrBaseline != null && h0.rhr >= rhrBaseline + 4) {
    drivers.push("Elevasi RHR");
  }
  // (5) Catatan Jurnal / Sakit: entri lifeEvents pada H-2..Hari-H.
  const window3Dates = new Set([shiftDateStr(targetDate, -2), shiftDateStr(targetDate, -1), targetDate]);
  if ((snapshot.lifeEvents?.events ?? []).some((e) => window3Dates.has(e.tanggal))) {
    drivers.push("Catatan Jurnal / Sakit");
  }

  const baselineKey = EVIDENCE_METRIC_BASELINE_KEY[metric];
  const bm = baselineKey ? baselines?.metrik?.[baselineKey] : null;
  const baselineRange = bm?.rentangTeks
    ?? (bm?.rentangNormal && bm.rentangNormal.length >= 2
      ? `${bm.rentangNormal[0]}–${bm.rentangNormal[1]}${bm.satuan ? ` ${bm.satuan}` : ""}`
      : null);

  const timeline3d: MatchedEvidenceTimelineEntry[] = ([["H-2", h2], ["H-1", h1], ["Hari-H", h0]] as const).map(([label, r], i) => ({
    label,
    tanggal: r?.date ?? shiftDateStr(targetDate, i - 2),
    tidurJam: r?.tidurJam ?? null,
    skorTidur: r?.skorTidur ?? null,
    olahraga: r?.olahraga ?? "-",
    stres: r?.stres ?? null,
    hrv: r?.hrv ?? null,
    rhr: r?.rhr ?? null,
  }));

  return {
    targetDate,
    metricSummary: {
      metric,
      label: EVIDENCE_METRIC_LABEL[metric],
      value: compactMetricValue(targetRow, metric),
      baselineRange,
    },
    detectedDrivers: drivers,
    timeline3d,
    windowDates,
  };
}
