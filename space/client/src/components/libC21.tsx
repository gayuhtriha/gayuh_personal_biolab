// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 21 dari 38; perilaku identik, hanya struktur berkas.
import { Activity } from "lucide-react";
import { EVIDENCE_METRIC_BASELINE_KEY, EVIDENCE_METRIC_LABEL, EVIDENCE_MONTHS_ID, compactMetricValue, monthlyExtremeDate, parseDailyHistoryCompact } from "./libC20";
import type { CompactDayRow, EvidenceMetric, EvidenceMonthlyLike, MatchedEvidence, MatchedEvidenceTimelineEntry } from "./libC20";

export function evPad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(ms)) return dateStr;
  return new Date(ms + deltaDays * 86400000).toISOString().slice(0, 10);
}

export function maxSessionMinutes(olahraga: string): number | null {
  let max: number | null = null;
  for (const m of olahraga.matchAll(/(\d+)\s*m\b/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && (max == null || n > max)) max = n;
  }
  return max;
}

export interface EvidenceInputLike {
  dailyHistoryCompact?: string | null;
  monthlyAggregates?: readonly EvidenceMonthlyLike[] | null;
  baselines?: { metrik: Record<string, { baseline?: number | null; rentangNormal?: readonly number[] | null; rentangTeks?: string | null; satuan?: string | null }> } | null;
  lifeEvents?: { events: readonly { tanggal: string }[] } | null;
  ambientStrain?: { cells: readonly { date: string; status: string }[] } | null;
}

export function extractQueryEvidence(userPrompt: string, snapshot: EvidenceInputLike): MatchedEvidence | null {
  const q = userPrompt.toLowerCase();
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

  let monthPrefix: string | null = null;
  let monthNum: number | null = null;
  for (const [name, num] of Object.entries(EVIDENCE_MONTHS_ID)) {
    if (new RegExp(`\\b${name}\\b`).test(q)) { monthNum = num; break; }
  }
  if (monthNum != null) {
    const yearMatch = q.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      monthPrefix = `${yearMatch[1]}-${evPad2(monthNum)}`;
    } else {
      const candidates = rows.filter((r) => Number(r.date.slice(5, 7)) === monthNum);
      if (candidates.length) monthPrefix = (candidates[candidates.length - 1]?.date ?? "").slice(0, 7);
    }
  }
  if (monthNum != null && !monthPrefix) return null;
  const scopeRows = monthPrefix ? rows.filter((r) => r.date.startsWith(monthPrefix)) : rows;

  let targetDate: string | null = null;
  const iso = q.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) targetDate = `${iso[1]}-${iso[2]}-${iso[3]}`;
  if (!targetDate) {
    const dm = q.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b(?:\s+(20\d{2}))?/);
    if (dm) {
      const mon = EVIDENCE_MONTHS_ID[dm[2] ?? ""];
      const day = Number(dm[1]);
      if (mon && day >= 1 && day <= 31) {
        const year = dm[3] ?? (monthPrefix ? monthPrefix.slice(0, 4) : (rows[rows.length - 1]?.date ?? "2026").slice(0, 4));
        targetDate = `${year}-${evPad2(mon)}-${evPad2(day)}`;
      }
    }
  }
  if (!targetDate) {
    const nums = [...q.matchAll(/\b(\d+(?:[.,]\d+)?)\b/g)]
      .map((m) => Number((m[1] ?? "").replace(",", ".")))
      .filter((n) => Number.isFinite(n) && n < 1900);
    for (const n of nums) {
      const hit = scopeRows.find((r) => compactMetricValue(r, metric) === n);
      if (hit) { targetDate = hit.date; break; }
    }
  }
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

  const drivers: string[] = [];
  const baselines = snapshot.baselines ?? null;
  if (window3.some((r) => r && ((r.tidurJam != null && r.tidurJam < 6.0) || (r.skorTidur != null && r.skorTidur < 60)))) {
    drivers.push("Defisit Tidur");
  }
  const highDrainDates = new Set((snapshot.ambientStrain?.cells ?? []).filter((c) => c.status === "berat").map((c) => c.date));
  if (window3.some((r) => r && ((maxSessionMinutes(r.olahraga) ?? 0) > 75 || highDrainDates.has(r.date)))) {
    drivers.push("Beban Latihan Tinggi");
  }
  const stressUpper = baselines?.metrik?.stres?.rentangNormal?.[1] ?? null;
  if (window3.some((r) => r && r.stres != null && ((stressUpper != null && r.stres > stressUpper) || r.stres > 40))) {
    drivers.push("Lonjakan Stres");
  }
  const rhrBaseline = baselines?.metrik?.rhr?.baseline ?? null;
  if (h0.rhr != null && rhrBaseline != null && h0.rhr >= rhrBaseline + 4) {
    drivers.push("Elevasi RHR");
  }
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

// View-model kartu bukti instan (identik server; judul & label persis).
export const EVIDENCE_CARD_TITLE = "Konteks & Sinyal Kausalitas Terdeteksi";

export const EVIDENCE_NO_DRIVERS_LABEL = "Tidak ada pemicu ekstrem H-2..H";

export function fmtEvidenceNum(v: number | null, digits = 0): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export interface EvidenceCardVM {
  title: string;
  icon: "Activity";
  anchorText: string;
  drivers: string[];
  noDriversLabel: string;
  columns: { label: string; tanggal: string; tidur: string; olahraga: string; stres: string; hrv: string }[];
}

export function evidenceCardModel(ev: MatchedEvidence): EvidenceCardVM {
  const ms = ev.metricSummary;
  const unit = ms.metric === "hrv" ? " ms" : ms.metric === "rhr" ? " bpm" : ms.metric === "tidur" ? " jam" : "";
  const valueText = ms.value == null ? "—" : `${fmtEvidenceNum(ms.value, ms.metric === "tidur" ? 1 : 0)}${unit}`;
  return {
    title: EVIDENCE_CARD_TITLE,
    icon: "Activity",
    anchorText: `${ev.targetDate} · ${ms.label} ${valueText}${ms.baselineRange ? ` · rentang normal ${ms.baselineRange}` : ""}`,
    drivers: ev.detectedDrivers,
    noDriversLabel: EVIDENCE_NO_DRIVERS_LABEL,
    columns: ev.timeline3d.map((e) => ({
      label: e.label,
      tanggal: e.tanggal,
      tidur: e.tidurJam == null ? "—" : `${fmtEvidenceNum(e.tidurJam, 1)} j`,
      olahraga: e.olahraga,
      stres: fmtEvidenceNum(e.stres),
      hrv: fmtEvidenceNum(e.hrv),
    })),
  };
}

export function EvidenceCard({ evidence }: { evidence: MatchedEvidence }) {
  const card = evidenceCardModel(evidence);
  return (
    <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface)] px-3.5 py-3 ring-1 ring-[var(--accent)]" role="status" aria-label={card.title}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
        <Activity size={14} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> {card.title}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
        <span className="font-semibold text-[var(--text)]">Jangkar Data:</span> {card.anchorText}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-2xs font-semibold text-[var(--text)]">Pil Pemicu Awal:</span>
        {card.drivers.length ? card.drivers.map((d) => (
          <span key={d} className="rounded-full bg-amber-500/15 px-2 py-0.5 text-2xs font-semibold text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">{d}</span>
        )) : (
          <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{card.noDriversLabel}</span>
        )}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-label="Mini linimasa 3 hari">
        {card.columns.map((c) => (
          <div key={c.label} className="rounded-lg bg-[var(--surface2)] px-2 py-1.5 ring-1 ring-[var(--border)]">
            <p className="text-micro font-semibold text-[var(--accent)]">{c.label} · {c.tanggal.slice(5)}</p>
            <p className="mt-0.5 text-2xs leading-snug text-[var(--dim)]">
              Tidur {c.tidur}<br />{c.olahraga}<br />Stres {c.stres} · HRV {c.hrv}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Kunci Gemini: HANYA localStorage peramban ini (identik server).
export const GEMINI_API_KEY_STORAGE_KEY = "biolab.geminiApiKey";

// ---------- Patch v0.10.2b: pengaturan Direct Gemini multi-model ----------
// Model, base URL, saklar pencarian web, dan level berpikir jalur kilat
// disimpan HANYA di localStorage peramban ini (identik server) — tidak
// pernah dikirim ke action Space, snapshot, atau payload tersimpan.
export const GEMINI_MODEL_STORAGE_KEY = "biolab.geminiModel";

export const GEMINI_CUSTOM_MODEL_STORAGE_KEY = "biolab.geminiCustomModel";

export const GEMINI_BASE_URL_STORAGE_KEY = "biolab.geminiBaseUrl";

export const GEMINI_WEB_SEARCH_STORAGE_KEY = "biolab.enableDirectWebSearch";

export const GEMINI_THINKING_LEVEL_STORAGE_KEY = "biolab.geminiThinkingLevel";

export const GEMINI_MODEL_PRESETS: readonly { id: string; label: string }[] = [
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Default — Cepat, Cerdas & Free Tier)" },
  { id: "gemini-4-neon", label: "Gemini 4 Neon (Frontier Cepat & Analisis Kompleks)" },
  { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Flagship Deep Reasoning)" },
  { id: "gemini-4-argon", label: "Gemini 4 Argon (Efficient Frontier)" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Agentic & Free Tier)" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra-Cepat & Free Tier)" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Google AI Studio Resmi — Cepat & Akurat)" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Google AI Studio Resmi — Penalaran Mendalam)" },
];

export const GEMINI_CUSTOM_MODEL_VALUE = "custom";

export const GEMINI_DEFAULT_MODEL_ID = "gemini-4-hydrogen";

export const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiThinkingLevel = "low" | "medium" | "high";

export const GEMINI_DEFAULT_THINKING_LEVEL: GeminiThinkingLevel = "medium";

export const GEMINI3_THINKING_BUDGETS: Record<GeminiThinkingLevel, number> = { low: 512, medium: 2048, high: 8192 };

export interface GeminiDirectSettings {
  selection: string;
  customModelId: string;
  modelId: string;
  baseUrl: string;
  webSearch: boolean;
  thinkingLevel: GeminiThinkingLevel;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function readGeminiApiKey(storage: KeyValueStorage): string | null {
  try {
    const t = storage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim();
    return t ? t : null;
  } catch {
    return null;
  }
}

export function saveGeminiApiKey(storage: KeyValueStorage, key: string): void {
  const t = key.trim();
  if (!t) {
    storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    return;
  }
  storage.setItem(GEMINI_API_KEY_STORAGE_KEY, t);
}

export function removeGeminiApiKey(storage: KeyValueStorage): void {
  storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
}

export function resolveGeminiModelId(selection: string, customModelId: string): string {
  if (selection === GEMINI_CUSTOM_MODEL_VALUE) {
    const t = customModelId.trim();
    return t ? t : GEMINI_DEFAULT_MODEL_ID;
  }
  return GEMINI_MODEL_PRESETS.some((p) => p.id === selection) ? selection : GEMINI_DEFAULT_MODEL_ID;
}

export function readGeminiDirectSettings(storage: KeyValueStorage): GeminiDirectSettings {
  let selection = GEMINI_DEFAULT_MODEL_ID;
  let customModelId = "";
  let baseUrl = GEMINI_DEFAULT_BASE_URL;
  let webSearch = true;
  let thinkingLevel: GeminiThinkingLevel = GEMINI_DEFAULT_THINKING_LEVEL;
  try {
    const sel = storage.getItem(GEMINI_MODEL_STORAGE_KEY)?.trim();
    if (sel) selection = sel;
    customModelId = storage.getItem(GEMINI_CUSTOM_MODEL_STORAGE_KEY) ?? "";
    const bu = storage.getItem(GEMINI_BASE_URL_STORAGE_KEY)?.trim();
    if (bu) baseUrl = bu.replace(/\/+$/, "");
    const ws = storage.getItem(GEMINI_WEB_SEARCH_STORAGE_KEY);
    if (ws != null) webSearch = ws !== "false";
    const tl = storage.getItem(GEMINI_THINKING_LEVEL_STORAGE_KEY);
    if (tl === "low" || tl === "medium" || tl === "high") thinkingLevel = tl;
  } catch {
    // storage tidak tersedia → semua nilai bawaan.
  }
  return { selection, customModelId, modelId: resolveGeminiModelId(selection, customModelId), baseUrl, webSearch, thinkingLevel };
}

export function saveGeminiModelSelection(storage: KeyValueStorage, selection: string, customModelId: string): void {
  storage.setItem(GEMINI_MODEL_STORAGE_KEY, selection);
  storage.setItem(GEMINI_CUSTOM_MODEL_STORAGE_KEY, customModelId);
}

export function saveGeminiBaseUrl(storage: KeyValueStorage, baseUrl: string): void {
  const t = baseUrl.trim();
  if (!t) {
    storage.removeItem(GEMINI_BASE_URL_STORAGE_KEY);
    return;
  }
  storage.setItem(GEMINI_BASE_URL_STORAGE_KEY, t);
}

export function saveGeminiWebSearch(storage: KeyValueStorage, enabled: boolean): void {
  storage.setItem(GEMINI_WEB_SEARCH_STORAGE_KEY, enabled ? "true" : "false");
}

export function saveGeminiThinkingLevel(storage: KeyValueStorage, level: GeminiThinkingLevel): void {
  storage.setItem(GEMINI_THINKING_LEVEL_STORAGE_KEY, level);
}

export function buildGeminiDirectUrl(baseUrl: string, modelId: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${modelId}:streamGenerateContent?alt=sse`;
}

// Pengetatan keamanan (temuan audit 2026-12-02): jalur Direct mengirim
// kunci API pengguna + bundel konteks kesehatan pribadi. Kunci &
// konteks itu HANYA boleh pergi ke host Google resmi — base URL teks
// bebas dari Pengaturan tidak pernah dipercaya begitu saja. Bila host
// bukan generativelanguage.googleapis.com, jalur Direct TIDAK mengirim
// apa pun ke sana (sendDirect berhenti sebelum fetch dan jatuh ke
// jalur bawaan dengan pemberitahuan, seperti kegagalan direct lain).
export const GEMINI_DIRECT_ALLOWED_HOST = "generativelanguage.googleapis.com";

export function geminiDirectHostAllowed(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname === GEMINI_DIRECT_ALLOWED_HOST;
  } catch {
    return false;
  }
}

export type GeminiThinkingConfig = { thinkingLevel: GeminiThinkingLevel } | { thinkingBudget: number };
