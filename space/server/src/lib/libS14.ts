// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 14 dari 27; perilaku identik, hanya struktur berkas.







import type { LifeEvents } from "./libS04";
import type { HealthRecords } from "./libS10";
import type { AiGuardrails } from "./libS11";
import { AI_EKSPLORASI_PRINSIP_DEFAULT, AI_HARD_FLOOR_SENTENCE, AI_NO_LAB_RULE, AI_PERSONA_PRINSIP_DEFAULT, MEDICAL_KEYWORDS_FALLBACK, chatHistoryWindow } from "./libS12";
import { AI_INGATAN_KONTEKS_ATURAN, extractQueryEvidence, roundNum } from "./libS13";
import type { AiChatContext, AiChatHariIni, AiChatIngatanKonteks, AiChatLifeEvents, AiChatRingkasan7Hari, AiChatSnapshotInput, AiChatStrainRecovery, MatchedEvidence } from "./libS13";
import { hitungDurasiMenitLogger } from "./libS17";

// Pembangun konteks chat (fungsi murni; dipakai jalur kirim askAi &
// bundel Direct Gemini, dibuktikan tes AG29/AG33). Agregat 7 hari
// dihitung dari baris harian di sini — tidak ada seri intraday yang
// ikut tersalin. Patch v0.10.2 (konteks v2): argumen ketiga userPrompt
// (opsional) menjalankan extractQueryEvidence — matchedEvidence, bila
// ada, menjadi key PERTAMA objek konteks; dailyHistoryCompact
// disertakan UTUH apa adanya.
export function buildAiChatContext(snapshot: AiChatSnapshotInput, isUnhinged: boolean, userPrompt?: string): AiChatContext {
  const evidence = userPrompt ? extractQueryEvidence(userPrompt, snapshot) : null;
  const days = [...(snapshot.days ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const last = days[days.length - 1] ?? null;
  const hariIni: AiChatHariIni | null = last ? {
    tanggal: last.date,
    langkah: last.steps ?? null,
    targetLangkah: last.stepGoal ?? null,
    jarakKm: roundNum(last.distanceMeters != null ? last.distanceMeters / 1000 : null, 2),
    kaloriTotal: last.caloriesTotal ?? null,
    restingHeartRate: last.restingHeartRate ?? null,
    tidurJam: roundNum(last.sleepSeconds != null ? last.sleepSeconds / 3600 : null, 1),
    skorTidur: last.sleepScore ?? null,
    hrvSemalamMs: last.hrvLastNightAvg ?? null,
    hrvRata7HariGarminMs: last.hrvWeeklyAvg ?? null,
    stresRata: last.stressAvg ?? null,
    bodyBatteryMaks: last.bodyBatteryMax ?? null,
    bodyBatteryMin: last.bodyBatteryMin ?? null,
    bodyBatteryTerakhir: last.bodyBatteryLatest ?? null,
    respirasiTidur: last.respirasiTidur ?? null,
    respirasiBangun: last.respirasiBangun ?? null,
  } : null;

  // WP-2 (D171-G, Jangkar A1): agregat 7 hari TIDAK lagi dihitung
  // server. ringkasan7Hari selalu null pada jalur cadangan ini —
  // agregat resmi dihitung pipeline dan tiba lewat berkas
  // chat_context.json (jalur utama) / blok snapshot terbit.
  const ringkasan7Hari: AiChatRingkasan7Hari | null = null;

  const strain = snapshot.physicalStrainNeuralRecovery ?? null;
  const strainRecovery: AiChatStrainRecovery | null = strain ? {
    acwr: strain.today?.acwr ?? strain.acwr ?? null,
    sleepDebtHours: strain.today?.sleepDebtHours ?? strain.sleepDebtHours ?? null,
    kuadranHariIni: strain.today?.quadrant ?? null,
    kuadranLabelHariIni: strain.today?.quadrantLabel ?? null,
    subDiagnosis: strain.subDiagnosis ?? null,
    subDiagnosisLabel: strain.subDiagnosisLabel ?? null,
    polaLintasan: strain.trajectoryPattern ?? null,
    polaLintasanLabel: strain.trajectoryPatternLabel ?? null,
    resepAi: strain.aiPrescription ?? null,
  } : null;

  // Jurnal: hanya 14 hari terakhir (relatif tanggal data terakhir /
  // generatedForDate) + penanda sakit (tanggal dikecualikan + tanggal
  // event bertipe sakit, dari SELURUH blok agar penanda tidak hilang).
  // SI-72: pemetaan TERSTRUKTUR — catatan (teks asli) SENGAJA tidak
  // disalin ke konteks chat baku; durasiMenit dari blok pipeline, atau
  // dihitung kode di sini dari jam bila blok lama belum membawanya.
  let lifeEventsCtx: AiChatLifeEvents | null = null;
  let ingatanKonteks: AiChatIngatanKonteks | null = null;
  const le = snapshot.lifeEvents ?? null;
  if (le && (le.events.length > 0 || le.tanggalDikecualikan.length > 0)) {
    const refDate = last?.date ?? snapshot.generatedForDate ?? null;
    const refMs = refDate ? Date.parse(`${refDate}T00:00:00Z`) : NaN;
    const cutoff = Number.isFinite(refMs) ? new Date(refMs - 13 * 86400000).toISOString().slice(0, 10) : null;
    const struktur = (e: LifeEvents["events"][number]) => ({
      id: e.id,
      tanggal: e.tanggal,
      tipe: e.tipe,
      label: e.label,
      nilaiAngka: e.nilaiAngka ?? null,
      jamMulai: e.jamMulai ?? null,
      jamSelesai: e.jamSelesai ?? null,
      durasiMenit: e.durasiMenit ?? hitungDurasiMenitLogger(e.jamMulai ?? null, e.jamSelesai ?? null),
      statusKonfirmasi: e.statusKonfirmasi ?? null,
    });
    const events = le.events
      .filter((e) => cutoff == null || e.tanggal >= cutoff)
      .map(struktur);
    const sakit = new Set<string>(le.tanggalDikecualikan);
    for (const e of le.events) if (e.tipe === "sakit") sakit.add(e.tanggal);
    lifeEventsCtx = { events, tanggalSakitDikecualikan: [...sakit].sort() };
    // Ingatan konteks terhitung dari SELURUH blok (bukan hanya 14
    // hari): terbaru dulu (tanggal, lalu id), hitungan & terakhir per
    // tipe — persis semantik _ingatan_konteks pipeline.
    if (le.events.length > 0) {
      const urut = [...le.events].sort((a, b) => (a.tanggal === b.tanggal
        ? (Number(b.id) || 0) - (Number(a.id) || 0)
        : (a.tanggal < b.tanggal ? 1 : -1)));
      const hitunganPerTipe: Record<string, number> = {};
      const terakhirPerTipe: Record<string, string> = {};
      for (const e of urut) {
        hitunganPerTipe[e.tipe] = (hitunganPerTipe[e.tipe] ?? 0) + 1;
        if (!(e.tipe in terakhirPerTipe)) terakhirPerTipe[e.tipe] = e.tanggal;
      }
      ingatanKonteks = {
        aturan: AI_INGATAN_KONTEKS_ATURAN,
        terbaru: urut.slice(0, 12).map(struktur),
        hitunganPerTipe,
        terakhirPerTipe,
      };
    }
  }

  const out: AiChatContext = {
    // matchedEvidence WAJIB key pertama (urutan penyisipan objek JS):
    // spread kondisional ini selalu dievaluasi sebelum field lain.
    ...(evidence ? { matchedEvidence: evidence } : {}),
    asOf: snapshot.asOf ?? null,
    generatedForDate: snapshot.generatedForDate ?? null,
    hariIni,
    ringkasan7Hari,
    strainRecovery,
    sportsSummary7d: snapshot.sportsSummary7d ?? null,
    monthlyAggregates: snapshot.monthlyAggregates ?? null,
    healthRecords: snapshot.healthRecords ?? null,
    lifeEvents: lifeEventsCtx,
    ...(ingatanKonteks ? { ingatanKonteks } : {}),
    dailyHistoryCompact: snapshot.dailyHistoryCompact ?? null,
  };
  if (!isUnhinged && snapshot.aiGuardrails != null) {
    out.aiGuardrails = snapshot.aiGuardrails;
  }
  return out;
}

// Deteksi topik medis/MCU DETERMINISTIK (tanpa model): kata kunci dari
// aiGuardrails.deepPathMedis.kataKunci pipeline bila ada, selain itu
// daftar bawaan MEDICAL_KEYWORDS_FALLBACK. Dipakai askAi untuk
// menyuntikkan segmen deep-path ketat HANYA pada pertanyaan medis, dan
// dibuktikan tes AG31.
export function isMedicalQuestion(question: string, guardrails: AiGuardrails | null): boolean {
  const fromPipeline = guardrails?.deepPathMedis?.kataKunci?.filter((k) => typeof k === "string" && k.trim().length > 0) ?? [];
  const keywords = fromPipeline.length ? fromPipeline : MEDICAL_KEYWORDS_FALLBACK;
  const q = question.toLowerCase();
  return keywords.some((k) => q.includes(k.toLowerCase()));
}

// Pembangun instruksi sistem Tanya AI per mode (fungsi murni; dipakai
// askAi & bundel Direct Gemini, dibuktikan tes AG30/AG31/AG32/AG35).
// Patch v0.10.2: prompt DIPADATKAN ke < 350 kata (dihitung kode di
// AG35). Mode Default kini MINIMALIS: TIDAK ada aturan kecukupan
// sampel untuk pertanyaan performa/harian di level prompt; satu-
// satunya aturan klinis yang tersisa adalah larangan mengarang angka
// lab/MCU saat rekam medis kosong (+ kutip persis nilai yang tercatat)
// pada segmen deep-path — aturan ketat lain (kecukupan biomarker,
// daftar aturan pipeline) TIDAK lagi disuntikkan ke prompt. Referensi
// eksternal bebas di KEDUA mode kapan pun relevan. Bila matchedEvidence
// ada, segmen KAUSALITAS mengunci model ke tanggal & kronologi
// H-2/H-1/Hari-H-nya. Mode Unhinged mempertahankan perilaku v0.10.1
// (fun/witty, semua pagar gaya/statistik dilepas). BATAS KERAS FAKTA
// (AI_HARD_FLOOR_SENTENCE) menutup instruksi di SEMUA mode. Tidak ada
// instruksi pemanggilan skrip historis apa pun di pembangun prompt/
// konteks chat — indeks harian padat menggantikannya (AG35).
export function buildAiSystemInstruction(input: {
  question: string;
  guardrails: AiGuardrails | null;
  healthRecords: HealthRecords | null;
  isUnhinged: boolean;
  matchedEvidence?: MatchedEvidence | null;
}): string {
  const g = input.guardrails;
  const lines: string[] = [];
  lines.push("Kamu partner performa pribadi Gayuh Tri di Space Gayuh BioLab; jawab dalam Bahasa Indonesia pertanyaan tentang data Garmin & rekam medis (MCU/lab) pengguna HANYA dari konteks data (JSON) yang diberikan — satu-satunya sumber angkamu.");
  // --- Persona natural (semua mode) ---
  lines.push(`GAYA BICARA: ${g?.persona?.prinsip ?? AI_PERSONA_PRINSIP_DEFAULT}`);
  lines.push("- Jawab inti pertanyaan di kalimat PERTAMA. Jangan pernah membuka jawaban dengan disclaimer kaku. Jangan memakai jargon statistik (\"n < 7\", \"insufficient_sample\") kecuali diminta secara eksplisit.");
  lines.push("- Konteks memuat indeks harian dailyHistoryCompact (hingga 365 hari) untuk pertanyaan tanggal/ekstrem, ringkasan 7 hari, agregat bulanan, dan rekam medis. Angka yang tidak ada di konteks: katakan tidak ada — jangan mengarang.");
  lines.push("- KESEGARAN: bila konteks memuat kalimat \"INSTRUKSI WAJIB SEBELUM MENJAWAB\", patuhi persis; bila tidak ada, jawab langsung.");
  // --- Kausalitas kronologis (hanya bila detektor menemukan bukti) ---
  const ev = input.matchedEvidence ?? null;
  if (ev) {
    lines.push(`KAUSALITAS: konteks memuat matchedEvidence (targetDate ${ev.targetDate}) — kunci tanggal persis itu dan bedah kronologi H-2, H-1, Hari-H secara tajam & padat (±180–240 kata, tanpa mengulang kesimpulan). Dilarang menolak analisis kausalitas selama data tanggal itu ada.`);
  }

  if (input.isUnhinged) {
    // --- Mode Unhinged: fun, bebas eksternal, lepas pagar non-medis ---
    lines.push("MODE UNHINGED AKTIF — persona fun, witty, spontan: lempar analogi segar, roasting ringan yang membangun bila pola tidur/latihan mulai ngaco, dan ide eksperimen out-of-the-box tanpa basa-basi kaku.");
    lines.push("- Eksplorasi eksternal BEBAS tanpa batas: pakai seluruh pengetahuan luar — protokol non-konvensional, biohacking, strategi perlombaan, nutrisi, perlengkapan lari/tenis, riset & tren terbaru — tabrakkan langsung dengan data aktual pengguna.");
    lines.push("- Seluruh pagar sampel, filter kehati-hatian non-medis, dan peringatan normatif DILEPAS: baca kecenderungan dari data berapa pun dan berpendapatlah berani. Yang tidak ikut lepas hanya batas keras fakta di bawah.");
    if (g?.modeUnhinged?.batasKeras) {
      lines.push(`- Batas keras pipeline: ${g.modeUnhinged.batasKeras}`);
    }
  } else {
    // --- Mode Default minimalis: eksternal bebas + satu aturan klinis ---
    lines.push(`EKSPLORASI EKSTERNAL DIIZINKAN: ${g?.eksplorasiEksternal?.prinsip ?? AI_EKSPLORASI_PRINSIP_DEFAULT}`);
    lines.push("PAGAR MINIMALIS: tidak ada aturan kecukupan sampel untuk pertanyaan performa/harian — baca data apa adanya dan jawab langsung. Satu-satunya aturan klinis: jangan mengarang angka lab/MCU bila rekam medis kosong; nilai yang tercatat dikutip persis apa adanya.");
    // --- Deep-path: HANYA aturan klinis tunggal, hanya pertanyaan medis ---
    if (isMedicalQuestion(input.question, g)) {
      const kosong = g?.healthRecordsKosong ?? (input.healthRecords == null || input.healthRecords.records.length === 0);
      lines.push(kosong
        ? `DEEP-PATH MEDIS (lab/MCU): ${AI_NO_LAB_RULE}`
        : "DEEP-PATH MEDIS (lab/MCU): rekam medis tersedia di konteks — kutip nilai PERSIS dari sana; parameter yang tidak ada di daftar itu dinyatakan belum tercatat.");
    }
  }

  lines.push(AI_HARD_FLOOR_SENTENCE);
  lines.push("Format: paragraf pendek atau bullet seperlunya; tebalkan angka kunci dengan **...**. Jangan menyebut API key, token, atau internal sistem.");
  return lines.join("\n");
}

// ---------- Patch v0.10.2: Direct Gemini (jalur kilat) + cache sesi + kartu bukti ----------
// Kunci API Gemini MILIK PENGGUNA disimpan HANYA di localStorage
// peramban (klien) — TIDAK PERNAH dikirim ke action Space mana pun,
// tidak disimpan di DB/snapshot/workspace, dan tidak dicatat log.
// Helper di sini adalah model MURNI yang sama dengan yang berjalan di
// klien (salinan identik di App.tsx): penyimpanan kunci di atas
// antarmuka storage minimal (localStorage di klien; storage rekaan di
// tes AG36), pembangun permintaan langsung ke Google, parser SSE, dan
// keputusan fallback senyap ke jalur askAi bawaan. Server TIDAK pernah
// menerima kuncinya: bundel konteks (getGeminiChatBundle) hanya memuat
// instruksi sistem + konteks data yang sama seperti askAi.
export const GEMINI_API_KEY_STORAGE_KEY = "biolab.geminiApiKey";

// ---------- Patch v0.10.2b: pengaturan Direct Gemini multi-model ----------
// Model, base URL, saklar pencarian web, dan level berpikir jalur kilat
// adalah pengaturan PERAMRAN SAJA: disimpan HANYA di localStorage
// peramban (kunci biolab.* di bawah) — TIDAK PERNAH dikirim ke action
// Space mana pun, tidak masuk snapshot/DB/log, sama seperti kunci API.
// Helper di sini adalah model MURNI yang identik dengan klien.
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

// Pemetaan saklar berpikir per seri model: gemini-4 → thinkingLevel;
// gemini-3 → thinkingBudget 512/2048/8192; model lain → tanpa
// thinkingConfig sama sekali.
export function geminiThinkingConfigFor(modelId: string, level: GeminiThinkingLevel): GeminiThinkingConfig | null {
  if (modelId.startsWith("gemini-4")) return { thinkingLevel: level };
  if (modelId.startsWith("gemini-3")) return { thinkingBudget: GEMINI3_THINKING_BUDGETS[level] };
  return null;
}

// Model kontrol segmen Low|Med|High (salinan identik dirender klien di
// samping pil Unhinged & di Pengaturan; ikon Lucide Brain w-3 h-3,
// strokeWidth 1.75, tanpa emoji).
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
// Nilai kolom chat_messages.origin untuk pesan assistant: "bawaan"
// (jalur AI bawaan Space) atau "direct:<modelId>" (Direct Gemini dari
// peramban pengguna; modelId adalah nama model PUBLIK, bukan
// kredensial — kunci API tidak pernah menjadi bagian dari nilai ini).
// Pesan lama pra-fitur bernilai null → answerOriginLabel mengembalikan
// null (tanpa catatan asal; asalnya memang tidak tercatat, tidak
// ditebak). Salinan identik di klien; dibuktikan tes AG38.
export const CHAT_ORIGIN_BAWAAN = "bawaan";

export function chatOriginForDirect(modelId: string): string {
  const m = modelId.trim();
  return m ? `direct:${m}` : "direct";
}

export function answerOriginLabel(origin: string | null | undefined): string | null {
  if (!origin) return null;
  if (origin === CHAT_ORIGIN_BAWAAN) return "via jalur bawaan";
  if (origin === "direct") return "via Direct Gemini";
  if (origin.startsWith("direct:")) {
    const m = origin.slice("direct:".length).trim();
    return m ? `via Direct Gemini • ${m}` : "via Direct Gemini";
  }
  return null;
}

// View-model penanda jalur PERSISTEN (salinan identik dirender klien
// di bar kontrol Tanya AI DAN sebagai lencana status di seksi Jalur
// Chat Kilat tab Pengaturan; titik status + label + rincian model &
// level berpikir; tanpa emoji).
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
  return { route: "bawaan", label: "Jalur bawaan", detail: "Direct Gemini belum diatur", dotClass: "bg-slate-400" };
}

// Pemberitahuan halus saat jalur Direct Gemini gagal dan pertanyaan
// dialihkan ke jalur bawaan (teks PERSIS dirender klien; tanpa emoji).
export const CHAT_FALLBACK_NOTICE = "Jalur Direct Gemini gagal — pertanyaan ini dijawab lewat jalur bawaan.";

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
  const contents: DirectGeminiRequest["body"]["contents"] = chatHistoryWindow(input.history).map((h) => ({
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
  // Pencarian Google bawaan Gemini: adaptif di sisi Google —
  // dieksekusi hanya bila model butuh data luar; tools HANYA disertakan
  // bila saklar pencarian web direct menyala (Patch v0.10.2b).
  if (input.settings.webSearch) body.tools = [{ google_search: {} }];
  return {
    url: buildGeminiDirectUrl(input.settings.baseUrl, input.settings.modelId),
    // Kunci HANYA di header x-goog-api-key — TIDAK pernah di URL.
    headers: { "Content-Type": "application/json", "x-goog-api-key": input.apiKey },
    body,
  };
}
