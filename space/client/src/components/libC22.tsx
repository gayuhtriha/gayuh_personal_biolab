// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 22 dari 38; perilaku identik, hanya struktur berkas.
import { useEffect, useState } from "react";
import { Brain, Check, NotebookPen } from "lucide-react";
import { loggerPenjelasView } from "./libC10";
import { GEMINI3_THINKING_BUDGETS, buildGeminiDirectUrl } from "./libC21";
import type { GeminiDirectSettings, GeminiThinkingConfig, GeminiThinkingLevel, KeyValueStorage } from "./libC21";
import { BlueprintExpander } from "./libC14";

// Pemetaan saklar berpikir per seri model: gemini-4 → thinkingLevel;
// gemini-3 → thinkingBudget 512/2048/8192; model lain → tanpa
// thinkingConfig sama sekali.
export function geminiThinkingConfigFor(modelId: string, level: GeminiThinkingLevel): GeminiThinkingConfig | null {
  if (modelId.startsWith("gemini-4")) return { thinkingLevel: level };
  if (modelId.startsWith("gemini-3")) return { thinkingBudget: GEMINI3_THINKING_BUDGETS[level] };
  return null;
}

// Model kontrol segmen Low|Med|High (identik server; ikon Lucide Brain
// w-3 h-3, strokeWidth 1.75, tanpa emoji).
export interface ThinkingLevelControlVM {
  icon: "Brain";
  iconClass: "w-3 h-3";
  strokeWidth: 1.75;
  ariaLabel: string;
  options: { value: GeminiThinkingLevel; label: string; active: boolean }[];
}

export function thinkingLevelControlModel(level: GeminiThinkingLevel): ThinkingLevelControlVM {
  return {
    icon: "Brain",
    iconClass: "w-3 h-3",
    strokeWidth: 1.75,
    ariaLabel: "Level berpikir Direct Gemini",
    options: [
      { value: "low", label: "Low", active: level === "low" },
      { value: "medium", label: "Med", active: level === "medium" },
      { value: "high", label: "High", active: level === "high" },
    ],
  };
}

// Menyalakan Unhinged menurunkan level berpikir ke "low"; mematikannya
// TIDAK mengubah level (perubahan manual sesudahnya tetap berlaku).
export function thinkingLevelOnUnhingedToggle(current: GeminiThinkingLevel, turningOn: boolean): GeminiThinkingLevel {
  return turningOn ? "low" : current;
}

// ---------- Penanda jalur & catatan asal jawaban (v0.10.2c) ----------
// Nilai origin jawaban (identik server): "bawaan" (jalur AI bawaan
// Space) atau "direct:<modelId>" (Direct Gemini dari peramban ini;
// modelId nama model PUBLIK, bukan kredensial). Pesan lama pra-fitur
// origin null → tanpa catatan asal (tidak ditebak).
export const CHAT_ORIGIN_BAWAAN = "bawaan";

export function chatOriginForDirect(modelId: string): string {
  const m = modelId.trim();
  return m ? `direct:${m}` : "direct";
}

export function answerOriginLabel(origin: string | null | undefined): string | null {
  if (!origin) return null;
  if (origin === CHAT_ORIGIN_BAWAAN) return "via Tri-Core Nexus";
  if (origin === "nexus") return "via Tri-Core Nexus";
  if (origin.startsWith("nexus:")) {
    const m = origin.slice("nexus:".length).trim();
    return m ? `via Tri-Core Nexus • ${m}` : "via Tri-Core Nexus";
  }
  if (origin === "direct") return "via Direct Gemini";
  if (origin.startsWith("direct:")) {
    const m = origin.slice("direct:".length).trim();
    return m ? `via Direct Gemini • ${m}` : "via Direct Gemini";
  }
  return null;
}

// View-model penanda jalur PERSISTEN (identik server): dirender di bar
// kontrol Tanya AI dan sebagai lencana status di seksi Jalur Chat
// Kilat tab Pengaturan. Tanpa emoji.
export interface ChatRouteBadgeVM {
  route: "direct" | "bawaan";
  label: string;
  detail: string;
  dotClass: string;
}

export function chatRouteBadgeModel(input: { hasKey: boolean; modelId: string; thinkingLevel: GeminiThinkingLevel }): ChatRouteBadgeVM {
  const levelLabel = input.thinkingLevel === "low" ? "Low" : input.thinkingLevel === "high" ? "High" : "Med";
  if (input.hasKey) {
    return { route: "direct", label: "Direct Gemini aktif", detail: `${input.modelId} • ${levelLabel}`, dotClass: "bg-emerald-500" };
  }
  return { route: "bawaan", label: "Tri-Core Nexus aktif", detail: "Sidang 3-Core AI + Log Memori Terpadu", dotClass: "bg-emerald-500" };
}

// Pemberitahuan halus saat jalur Direct Gemini gagal dan pertanyaan
// dialihkan ke jalur bawaan (teks PERSIS, identik server).
export const CHAT_FALLBACK_NOTICE = "Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan.";

// WP-1 (D170-G): label wajib Direct Gemini. (1) Bila pencarian web
// aktif, balasan WAJIB berlabel mencolok bahwa sebagian isinya berasal
// dari hasil pencarian web — luar pustaka, BUKAN dari data Garmin.
// (2) Teks yang masih mengalir (stream) adalah DRAF yang belum
// terverifikasi: status terverifikasi hanya lahir sesudah teks akhir
// melewati pemeriksa angka server lewat saveDirectChatExchange.
export const DIRECT_WEB_SEARCH_LABEL = "Pencarian web aktif — sebagian isi jawaban ini berasal dari hasil pencarian web di luar data Garmin kamu, bukan dari data Garmin.";

export const DIRECT_UNVERIFIED_LABEL = "Belum terverifikasi — teks ini masih draf yang mengalir; pemeriksaan angka di server belum selesai, jadi jangan anggap final.";

// Cache jawaban sesi (sessionStorage; identik server).
export const CHAT_CACHE_STORAGE_KEY = "biolab.chatCache.v1";

export const CHAT_CACHE_MAX_ENTRIES = 20;

export const CHAT_HISTORY_LIMIT = 20;

// v0.10.2c: entri cache juga membawa `origin` agar gema cache sesi
// tetap menampilkan catatan asal jawaban (entri lama tanpa field ini
// dibaca sebagai "bawaan").
export interface ChatCacheEntry { key: string; question: string; mode: "Default" | "Unhinged"; answer: string; at: number; origin?: string; webSearch?: boolean }

export function chatCacheKey(question: string, mode: string, asOf: string | null, modelId: string, thinkingLevel: string): string {
  const raw = `${mode}|${asOf ?? ""}|${modelId}|${thinkingLevel}|${question.trim()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function readChatCache(storage: KeyValueStorage): ChatCacheEntry[] {
  try {
    const raw = storage.getItem(CHAT_CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is ChatCacheEntry => !!e && typeof e === "object"
      && typeof (e as ChatCacheEntry).key === "string" && typeof (e as ChatCacheEntry).answer === "string");
  } catch {
    return [];
  }
}

// (Varian pengambil teks-saja getCachedChatAnswer hidup di server
// untuk tes AG36–AG38; klien memakai getCachedChatEntry agar catatan
// asal jawaban ikut terbaca.)
export function getCachedChatEntry(storage: KeyValueStorage, question: string, mode: "Default" | "Unhinged", asOf: string | null, modelId: string, thinkingLevel: string): { answer: string; origin: string; webSearch: boolean } | null {
  const key = chatCacheKey(question, mode, asOf, modelId, thinkingLevel);
  const entry = readChatCache(storage).find((e) => e.key === key);
  if (!entry) return null;
  return { answer: entry.answer, origin: entry.origin ?? CHAT_ORIGIN_BAWAAN, webSearch: entry.webSearch === true };
}

export function putCachedChatAnswer(storage: KeyValueStorage, input: { question: string; mode: "Default" | "Unhinged"; asOf: string | null; modelId: string; thinkingLevel: string; answer: string; at: number; origin?: string; webSearch?: boolean }): void {
  const key = chatCacheKey(input.question, input.mode, input.asOf, input.modelId, input.thinkingLevel);
  const entries = readChatCache(storage).filter((e) => e.key !== key);
  entries.push({ key, question: input.question, mode: input.mode, answer: input.answer, at: input.at, origin: input.origin ?? CHAT_ORIGIN_BAWAAN, webSearch: input.webSearch === true });
  while (entries.length > CHAT_CACHE_MAX_ENTRIES) entries.shift();
  try {
    storage.setItem(CHAT_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // sessionStorage penuh/tidak tersedia — cache dilewati diam-diam.
  }
}

// Pembangun permintaan Direct Gemini + parser SSE (identik server).
export interface GeminiChatTurn { role: "user" | "assistant"; content: string }

export interface DirectGeminiRequestBody {
  systemInstruction: { parts: { text: string }[] };
  contents: { role: "user" | "model"; parts: { text: string }[] }[];
  tools?: { google_search: Record<string, unknown> }[];
  generationConfig: { temperature: number; thinkingConfig?: GeminiThinkingConfig };
}

export interface DirectGeminiRequest {
  url: string;
  headers: Record<string, string>;
  body: DirectGeminiRequestBody;
}

export function buildDirectGeminiRequest(input: {
  apiKey: string;
  systemInstruction: string;
  contextText: string;
  history: readonly GeminiChatTurn[];
  question: string;
  isUnhinged: boolean;
  settings: Pick<GeminiDirectSettings, "modelId" | "baseUrl" | "webSearch" | "thinkingLevel">;
}): DirectGeminiRequest {
  const contents: DirectGeminiRequest["body"]["contents"] = input.history.slice(-CHAT_HISTORY_LIMIT).map((h) => ({
    role: h.role === "assistant" ? "model" as const : "user" as const,
    parts: [{ text: h.content }],
  }));
  contents.push({
    role: "user",
    parts: [{ text: `${input.contextText}\n\nPERTANYAAN TERBARU PENGGUNA:\n${input.question}` }],
  });
  const thinkingConfig = geminiThinkingConfigFor(input.settings.modelId, input.settings.thinkingLevel);
  const body: DirectGeminiRequestBody = {
    systemInstruction: { parts: [{ text: input.systemInstruction }] },
    contents,
    generationConfig: {
      temperature: input.isUnhinged ? 0.92 : 0.5,
      ...(thinkingConfig ? { thinkingConfig } : {}),
    },
  };
  // Tools pencarian Google HANYA disertakan bila saklar pencarian web
  // direct menyala (Patch v0.10.2b).
  if (input.settings.webSearch) body.tools = [{ google_search: {} }];
  return {
    url: buildGeminiDirectUrl(input.settings.baseUrl, input.settings.modelId),
    headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
    body,
  };
}

// Tangga kompatibilitas HTTP 400 (Patch v0.10.2b, identik server):
// varian permintaan direct berurutan — (1) utuh, (2) tanpa
// thinkingConfig, (3) tanpa thinkingConfig DAN tanpa tools. Varian yang
// identik dengan pendahulunya dilewati.
export function directGeminiRetryVariants(request: DirectGeminiRequest): DirectGeminiRequest[] {
  const variants: DirectGeminiRequest[] = [request];
  const noThinking: DirectGeminiRequest = {
    ...request,
    body: { ...request.body, generationConfig: { temperature: request.body.generationConfig.temperature } },
  };
  if (JSON.stringify(noThinking.body) !== JSON.stringify(request.body)) variants.push(noThinking);
  const bare: DirectGeminiRequest = {
    ...noThinking,
    body: {
      systemInstruction: noThinking.body.systemInstruction,
      contents: noThinking.body.contents,
      generationConfig: noThinking.body.generationConfig,
    },
  };
  const last = variants[variants.length - 1];
  if (last && JSON.stringify(bare.body) !== JSON.stringify(last.body)) variants.push(bare);
  // Fallback otomatis ke model resmi Google AI Studio (gemini-2.5-flash) bila alias lama mengembalikan 404/400
  if (/\/models\/gemini-(4-|3\.8-|3\.5-)/.test(request.url)) {
    const officialUrl = request.url.replace(/\/models\/[^:?]+/, "/models/gemini-2.5-flash");
    variants.push({ ...bare, url: officialUrl });
  }
  return variants;
}

export function extractGeminiTextFromJsonLine(jsonText: string): string {
  try {
    const parsed = JSON.parse(jsonText) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parts = parsed.candidates?.[0]?.content?.parts ?? [];
    return parts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("");
  } catch {
    return "";
  }
}

export interface GeminiSseParser { push: (chunk: string) => string; flush: () => string }

export function createGeminiSseParser(): GeminiSseParser {
  let buffer = "";
  const drain = (final: boolean): string => {
    const lines = buffer.split("\n");
    buffer = final ? "" : (lines.pop() ?? "");
    let out = "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      out += extractGeminiTextFromJsonLine(data);
    }
    return out;
  };
  return {
    push: (chunk: string) => { buffer += chunk; return drain(false); },
    flush: () => drain(true),
  };
}

// Patch v0.10.2b: kontrol segmen level berpikir Direct Gemini
// (Low | Med | High) — SATU komponen bersama untuk bar kontrol Tanya AI
// (di samping pil Unhinged) dan seksi Direct Gemini di Pengaturan;
// state-nya persisten di localStorage lewat pemanggil. Ikon Lucide
// Brain w-3 h-3 strokeWidth 1.75; tanpa emoji (model: thinkingLevelControlModel).
export function ThinkingLevelControl({ level, onChange }: { level: GeminiThinkingLevel; onChange: (level: GeminiThinkingLevel) => void }) {
  const model = thinkingLevelControlModel(level);
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={model.ariaLabel}>
      <Brain className={model.iconClass} strokeWidth={model.strokeWidth} aria-hidden />
      <div className="inline-flex overflow-hidden rounded-full border border-[var(--border)]">
        {model.options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.active}
            aria-label={`Level berpikir ${o.label}${o.active ? " (aktif)" : ""}`}
            onClick={() => onChange(o.value)}
            className={`px-2.5 py-1.5 text-2xs font-semibold transition-colors ${o.active ? "bg-[var(--accent)] text-[#0f172a]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- SI-72 (D167-G): Card Penjelas Logger (tab chat AI) ----------
// Kartu ramping mandat tampilan user: judul + satu baris ringkas +
// poin kunci menonjol; rincian (cara kerja, aturan jendela koreksi,
// privasi) di expander. Isi dari model loggerPenjelasView (salinan
// identik server, dibuktikan AG89).
export function LoggerPenjelasCard() {
  const vm = loggerPenjelasView();
  // Utang UX 390px (WP-5, D174-G): kartu penjelas menyusut otomatis
  // menjadi 1 baris sesudah pertama kali dibaca. Kunjungan pertama
  // tampil penuh dan menandai sudah-dibaca di penyimpanan lokal;
  // kunjungan berikutnya tampil 1 baris (judul + tombol buka).
  const SUDAH_DIBACA_KEY = "biolab.loggerPenjelasDibaca.v1";
  const [pernahDibaca] = useState<boolean>(() => {
    try { return window.localStorage.getItem(SUDAH_DIBACA_KEY) === "1"; } catch { return false; }
  });
  const [dibukaManual, setDibukaManual] = useState(false);
  useEffect(() => {
    try { window.localStorage.setItem(SUDAH_DIBACA_KEY, "1"); } catch { /* abaikan */ }
  }, []);
  if (pernahDibaca && !dibukaManual) {
    return (
      <section aria-label="Penjelasan pencatat konteks chat" className="mb-3 flex min-h-[44px] items-center justify-between gap-2 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-2 ring-1 ring-[var(--border)]">
        <p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-[var(--text)]">
          <NotebookPen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> {vm.judul}
        </p>
        <button type="button" aria-label="Buka lagi penjelasan pencatat konteks" onClick={() => setDibukaManual(true)} className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-2 text-xs font-semibold text-[var(--accent)]">
          Buka
        </button>
      </section>
    );
  }
  return (
    <section aria-label="Penjelasan pencatat konteks chat" className="mb-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
        <NotebookPen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> {vm.judul}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.ringkas}</p>
      <ul className="mt-2.5 space-y-1.5">
        {vm.poinKunci.map((p) => (
          <li key={p} className="flex items-start gap-2 text-sm font-medium text-[var(--text)]">
            <Check size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden /> {p}
          </li>
        ))}
      </ul>
      <BlueprintExpander label="Cara kerja & aturan koreksi">
        {vm.rincian.map((r) => (
          <p key={r.slice(0, 24)} className="text-sm leading-relaxed text-[var(--dim)]">{r}</p>
        ))}
      </BlueprintExpander>
    </section>
  );
}
