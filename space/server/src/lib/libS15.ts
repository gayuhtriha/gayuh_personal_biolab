// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 15 dari 27; perilaku identik, hanya struktur berkas.







import type { SportsSummary } from "./libS10";
import type { AiChatContext, MatchedEvidence } from "./libS13";
import { CHAT_ORIGIN_BAWAAN } from "./libS14";
import type { DirectGeminiRequest, KeyValueStorage } from "./libS14";

// Tangga kompatibilitas HTTP 400 (Patch v0.10.2b): varian permintaan
// direct berurutan — (1) utuh, (2) tanpa thinkingConfig, (3) tanpa
// thinkingConfig DAN tanpa tools. Varian yang identik dengan
// pendahulunya dilewati agar tidak ada percobaan ganda yang sia-sia.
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

export function extractGeminiSseText(payload: string): string {
  let out = "";
  for (const line of payload.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("data:")) continue;
    const data = t.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    out += extractGeminiTextFromJsonLine(data);
  }
  return out;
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

export type DirectGeminiFetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

// Keputusan jalur chat: kunci kosong / jaringan gagal / non-200 /
// respons kosong → fallback SENYAP ke jalur AI bawaan (askAi), tanpa
// error yang mengganggu pengguna (dibuktikan tes AG36 dengan fetch
// rekaan; klien memakai varian streaming dari pola yang sama).
export async function attemptDirectGemini(input: {
  apiKey: string | null;
  request: DirectGeminiRequest;
  fetchImpl: DirectGeminiFetch;
}): Promise<{ path: "direct"; text: string } | { path: "fallback"; reason: string }> {
  if (!input.apiKey) return { path: "fallback", reason: "kunci kosong" };
  // Patch v0.10.2b: tangga kompatibilitas — HTTP 400 pada satu varian
  // mencoba varian berikutnya (tanpa thinkingConfig, lalu juga tanpa
  // tools); kegagalan non-400 atau tangga habis → fallback senyap.
  const variants = directGeminiRetryVariants(input.request);
  for (let i = 0; i < variants.length; i++) {
    const variant = variants[i];
    if (!variant) continue;
    try {
      const res = await input.fetchImpl(variant.url, {
        method: "POST",
        headers: variant.headers,
        body: JSON.stringify(variant.body),
      });
      if (res.status === 400 && i < variants.length - 1) continue;
      if (!res.ok) return { path: "fallback", reason: `HTTP ${res.status}` };
      const text = extractGeminiSseText(await res.text());
      if (!text.trim()) return { path: "fallback", reason: "respons kosong" };
      return { path: "direct", text };
    } catch {
      return { path: "fallback", reason: "jaringan gagal" };
    }
  }
  return { path: "fallback", reason: "HTTP 400" };
}

// Cache jawaban per sesi peramban (sessionStorage di klien): kunci =
// hash FNV-1a atas (pertanyaan + mode Default/Unhinged + snapshot.asOf +
// model Gemini + level berpikir — Patch v0.10.2b: mengganti model atau
// level berpikir tidak pernah menyajikan jawaban cache basi).
// Hanya jawaban SUKSES yang disimpan; maks 20 entri, eviksi FIFO.
export const CHAT_CACHE_STORAGE_KEY = "biolab.chatCache.v1";

export const CHAT_CACHE_MAX_ENTRIES = 20;

// v0.10.2c: entri cache juga membawa `origin` (nilai asal jawaban yang
// sama seperti kolom chat_messages.origin) agar gema cache sesi tetap
// menampilkan catatan asal jawaban. Entri lama tanpa field ini dibaca
// sebagai "bawaan" oleh getCachedChatEntry.
export interface ChatCacheEntry { key: string; question: string; mode: "Default" | "Unhinged"; answer: string; at: number; origin?: string }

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

export function getCachedChatAnswer(storage: KeyValueStorage, question: string, mode: "Default" | "Unhinged", asOf: string | null, modelId: string, thinkingLevel: string): string | null {
  const key = chatCacheKey(question, mode, asOf, modelId, thinkingLevel);
  return readChatCache(storage).find((e) => e.key === key)?.answer ?? null;
}

export function getCachedChatEntry(storage: KeyValueStorage, question: string, mode: "Default" | "Unhinged", asOf: string | null, modelId: string, thinkingLevel: string): { answer: string; origin: string } | null {
  const key = chatCacheKey(question, mode, asOf, modelId, thinkingLevel);
  const entry = readChatCache(storage).find((e) => e.key === key);
  if (!entry) return null;
  return { answer: entry.answer, origin: entry.origin ?? CHAT_ORIGIN_BAWAAN };
}

export function putCachedChatAnswer(storage: KeyValueStorage, input: { question: string; mode: "Default" | "Unhinged"; asOf: string | null; modelId: string; thinkingLevel: string; answer: string; at: number; origin?: string }): void {
  const key = chatCacheKey(input.question, input.mode, input.asOf, input.modelId, input.thinkingLevel);
  const entries = readChatCache(storage).filter((e) => e.key !== key);
  entries.push({ key, question: input.question, mode: input.mode, answer: input.answer, at: input.at, origin: input.origin ?? CHAT_ORIGIN_BAWAAN });
  while (entries.length > CHAT_CACHE_MAX_ENTRIES) entries.shift();
  try {
    storage.setItem(CHAT_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // sessionStorage penuh/tidak tersedia — cache dilewati diam-diam.
  }
}

// View-model kartu bukti instan (salinan identik di klien; dibuktikan
// tes AG36). Judul & label PERSIS brief; tanpa emoji di string mana pun.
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

// Blok konteks data chat (fungsi murni; dipakai askAi lewat
// buildAiChatUserPrompt dan jalur Direct Gemini sebagai contextText —
// dibuktikan tes AG35: TIDAK ada instruksi pemanggilan skrip historis
// di jalur chat; indeks harian padat di dalam konteks menggantikannya).
export function buildAiChatDataContext(input: {
  ownerFullName: string | null;
  periodText: string;
  freshnessLines: string;
  sementaraCtx: string | null;
  configCtx: string;
  slimContext: AiChatContext;
}): string {
  return `
PEMILIK: ${input.ownerFullName ?? "Gayuh Tri"}
PERIODE DATA: ${input.periodText}
${input.freshnessLines}${input.sementaraCtx ? `\n${input.sementaraCtx}` : ""}
${input.configCtx}

KONTEKS DATA RINGKAS (JSON — dihitung kode dari data Garmin/MCU tersimpan; SATU-SATUNYA sumber angka tentang pengguna untuk jawabanmu):
${JSON.stringify(input.slimContext)}
`.trim();
}

// Perakitan prompt pengguna chat jalur bawaan (fungsi murni).
export function buildAiChatUserPrompt(input: {
  ownerFullName: string | null;
  periodText: string;
  freshnessLines: string;
  sementaraCtx: string | null;
  configCtx: string;
  slimContext: AiChatContext;
  historyText: string;
  question: string;
}): string {
  return `DATA GARMIN PENGGUNA:
${buildAiChatDataContext(input)}

RIWAYAT PERCAKAPAN SEBELUMNYA:
${input.historyText}

PERTANYAAN TERBARU PENGGUNA:
${input.question}

Jawab pertanyaan terbaru tersebut sekarang, berdasarkan data di atas.`;
}

// ---------- Step v1.0: view-model kartu Aktivitas Olahraga 7 hari ----------
// Salinan identik di klien; dibuktikan tes AG24. View-model hanya
// memformat angka pipeline (durasi jam/menit, jarak koma desimal
// Indonesia) dan menyusun teks chip per cabang — urutan sesi = urutan
// payload (terbaru di atas, dari pipeline). Kartu TERLIPAT secara
// default dengan footer AI INSIGHT selalu terlihat.
export function fmtDurasiMenitId(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || !Number.isFinite(totalMinutes)) return "—";
  const m = Math.round(totalMinutes);
  const h = Math.floor(m / 60);
  const sisa = m % 60;
  if (h > 0) return sisa > 0 ? `${h}j ${sisa}m` : `${h}j`;
  return `${sisa} mnt`;
}

export function fmtKmDesimalId(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return "—";
  return `${km.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`;
}

export interface SportsChipVM { sportKey: string; text: string; summary: boolean }

// Hari singkat dari dateLabel sesi ("Sab, 29 Nov" → "Sab") — chip
// ringkasan memakai NAMA AKTIVITAS ASLI Garmin + hari (Step 0.10),
// bukan kategori generik per cabang.
export function sportsDayShort(dateLabel: string | null | undefined): string {
  if (!dateLabel) return "—";
  const first = dateLabel.split(",")[0]?.trim();
  return first ? first : dateLabel;
}

export const SPORTS_MAX_CHIPS = 4;

export interface SportsActivityVM {
  id: number | string;
  sportKey: string;
  title: string | null;
  dateLabel: string | null;
  timeRange: string | null;
  durationTeks: string;
  distanceKm: number | null;
  distanceTeks: string | null;
  avgPace: string | null;
  avgHr: number | null;
  maxHr: number | null;
  // Lebar mini-bar zona HR (persen apa adanya dari pipeline); null bila
  // hrZonesPct null → bar disembunyikan.
  zoneWidths: [number, number, number, number, number] | null;
}

export interface SportsSummaryCardVM {
  totalSessions: number | null;
  totalDurationTeks: string;
  totalDistanceTeks: string;
  chips: SportsChipVM[];
  activities: SportsActivityVM[];
  aiInsight: string | null;
  collapsedByDefault: true;
}

export function sportsSummaryCardView(block: SportsSummary | null | undefined): SportsSummaryCardVM | null {
  if (!block) return null;
  // Step 0.10 (A5): chip ringkasan dibangun dari DAFTAR AKTIVITAS —
  // nama aktivitas asli Garmin + hari singkat ("Banyumas Running •
  // Jum", "Tennis • Sel"), terurut terbaru di atas seperti payload.
  // Lebih dari 4 sesi → 4 chip aktivitas terbaru + 1 chip ringkasan
  // "+N lainnya"; panel ekspansi tetap memuat SEMUA sesi.
  const allActs = block.activities ?? [];
  const shownActs = allActs.length > SPORTS_MAX_CHIPS ? allActs.slice(0, SPORTS_MAX_CHIPS) : allActs;
  const chips: SportsChipVM[] = shownActs.map((a) => ({
    sportKey: a.sportKey,
    text: `${a.title ?? "Aktivitas"} • ${sportsDayShort(a.dateLabel)}`,
    summary: false,
  }));
  if (allActs.length > SPORTS_MAX_CHIPS) {
    chips.push({ sportKey: "lainnya", text: `+${allActs.length - SPORTS_MAX_CHIPS} lainnya`, summary: true });
  }
  const activities: SportsActivityVM[] = (block.activities ?? []).map((a) => {
    const z = a.hrZonesPct;
    const zoneWidths: SportsActivityVM["zoneWidths"] = z
      ? [z.z1 ?? 0, z.z2 ?? 0, z.z3 ?? 0, z.z4 ?? 0, z.z5 ?? 0]
      : null;
    return {
      id: a.id,
      sportKey: a.sportKey,
      title: a.title ?? null,
      dateLabel: a.dateLabel ?? null,
      timeRange: a.timeRange ?? null,
      durationTeks: fmtDurasiMenitId(a.durationMinutes),
      distanceKm: a.distanceKm ?? null,
      distanceTeks: a.distanceKm != null ? fmtKmDesimalId(a.distanceKm) : null,
      avgPace: a.avgPace ?? null,
      avgHr: a.avgHr ?? null,
      maxHr: a.maxHr ?? null,
      zoneWidths,
    };
  });
  return {
    totalSessions: block.totalSessions ?? null,
    totalDurationTeks: fmtDurasiMenitId(block.totalDurationMinutes),
    totalDistanceTeks: fmtKmDesimalId(block.totalDistanceKm),
    chips,
    activities,
    aiInsight: block.aiInsight ?? null,
    collapsedByDefault: true,
  };
}

// ---------- Step v1.0: model cangkang aplikasi (dock, status sync, Diagnostik) ----------
// Konstanta + fungsi MURNI yang dipakai klien untuk dock navigasi 5
// item, baris status sync ringkas, dan menu Diagnostik bersih; salinan
// identik di klien, dibuktikan tes AG25. Tidak ada emoji di label mana
// pun — ikon dirujuk dengan NAMA komponen Lucide.
export const NAV_DOCK_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "LayoutGrid" },
  { id: "tren", label: "Tren & Aktivitas", icon: "Activity" },
  { id: "chat", label: "Tanya AI", icon: "Sparkles" },
  { id: "jurnal", label: "Jurnal", icon: "BookOpen" },
  { id: "lainnya", label: "Lainnya", icon: "SlidersHorizontal" },
] as const;

export const NAV_DOCK_CLASS = "sticky top-2 z-30 grid grid-cols-5 gap-1 rounded-2xl bg-[#020617]/90 border border-white/20 p-1 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px] md:max-w-2xl";

export const NAV_ACTIVE_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";

export const NAV_ACTIVE_ICON_CLASS = "text-[#0f172a]";

// ---------- Overhaul Glassmorphism + Dark Mode (OLED) — perintah user
// 2026-12-02; dokumen resmi garmin_base_graph/docs/DESAIN_GLASS_OLED.md
// ----------
// Token tema (bukti kontras ≥4,5:1 dihitung dari nilai-nilai ini —
// jangan diganti di luar token). Salinan identik di klien; dikunci
// tes AG55. Kelas dock di atas memakai token kaca pekat yang sama
// (bg-[#020617]/90 = isi rgba(2,6,23,0.90), border-white/20 =
// rgba(255,255,255,0.20), backdrop-blur-[20px]); tab aktif memakai
// isian aksen #22C55E dengan teks gelap #0F172A (teks putih di atas
// aksen hanya 2,28:1 — GAGAL).
// REVISI "KACA TERLIHAT" (perintah user 2026-12-02 11:50, contoh rasa
// visual uupm.cc): ronde sebelumnya membuktikan kaca 0,82 di atas
// hitam polos LULUS kontras tetapi efek kacanya TIDAK TERLIHAT (kartu
// terbaca blok gelap pekat — tidak ada cahaya di belakang kaca untuk
// diburamkan/ditembus). Revisi ini: (1) latar halaman membawa pendar
// gradien kalem (token gradien* di bawah; kelas .latar-glow di
// theme.css); (2) isi kartu turun ke 0,55 + garis tepi 0,26 + kilau
// tepi atas pada bayangan, supaya tembus cahaya & blur sungguh
// terasa; (3) kontras DIBUKTIKAN ULANG dengan skrip sampel geometri
// gradien (grid 200×200, portrait HP + desktop).
// REVISI "GRADIEN LEBIH KAYA" (perintah user 2026-12-02 12:03: "Buat
// warna gradient lebih banyak, warnanya tetap harmonis dan elegan
// seperti contoh"): pendar diperbanyak dari 4 menjadi 8 lapis —
// keluarga dingin biru 0,42 → indigo 0,22 (BARU) → ungu violet 0,13
// (BARU) → langit 0,16 → teal 0,10 (BARU) → hijau 0,12, diseimbangkan
// aksen hangat amber 0,34 di kanan bawah + mawar 0,08 (BARU) sangat
// redup di kiri bawah. Sampel geometri ulang atas 8 lapis: titik
// latar paling terang hanya lum 0,019 (#132548, tumpang tindih
// biru+indigo+langit) sehingga semua teks tetap ≥4,5:1 — terburuk
// kartu 0,55: utama 15,95 · sekunder 6,51 · prioritas 6,20; teks
// langsung di atas gradien: sekunder 5,90 · prioritas 5,62. Elemen lengket (dock,
// Kembali, komposer chat) tetap kaca PEKAT 0,90 sesuai aturan elemen
// lengket dokumen desain Bagian 3.5 — di belakangnya bisa ada isi
// terang bergerak (peta rute, gelembung aksen), jadi set latar ujinya
// tetap memuat terang terburuk #9CA3AF (sekunder pekat 7,03:1).
export const TEMA_GLASS_OLED = {
  latarDasar: "#000000",
  kartuIsi: "rgba(15, 23, 42, 0.55)",
  kartuBlurPx: 16,
  kartuBorder: "rgba(255, 255, 255, 0.26)",
  kartuBayangan: "inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 32px rgba(0, 0, 0, 0.45)",
  kartuRadiusPx: 16,
  pekatIsi: "rgba(2, 6, 23, 0.90)",
  pekatBlurPx: 20,
  gradienBiru: "rgba(37, 99, 235, 0.42)",
  gradienIndigo: "rgba(99, 102, 241, 0.22)",
  gradienLangit: "rgba(56, 189, 248, 0.16)",
  gradienUngu: "rgba(139, 92, 246, 0.13)",
  gradienHijau: "rgba(34, 197, 94, 0.12)",
  gradienTeal: "rgba(45, 212, 191, 0.10)",
  gradienMawar: "rgba(244, 114, 182, 0.08)",
  gradienAmber: "rgba(217, 119, 6, 0.34)",
  teksUtama: "#F8FAFC",
  teksSekunder: "#94A3B8",
  aksen: "#22C55E",
  teksDiAksen: "#0F172A",
  statusBaik: "#A3E635",
  statusPerhatian: "#FBBF24",
  statusPrioritas: "#FB7185",
  seriUtama: "#38BDF8",
  seriKedua: "#A78BFA",
  seriPembanding: "#FBBF24",
} as const;

// Kontrol "Kembali" lengket di halaman detail aktivitas (usulan 5b
// dokumen desain): kaca pekat + sasaran sentuh ≥44px, selalu terjangkau
// tanpa menggulir ke atas; isi halaman mengalir di bawahnya dengan
// jarak penyeimbang dari susunan lengket itu sendiri.
export const KEMBALI_LENGKET_CLASS = "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-[#020617]/90 px-4 py-2 text-sm font-semibold text-[#f8fafc] shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px]";

// Label saklar Tren utuh (usulan 5c dokumen desain): nilai internal
// tetap "7H"/"14H" (kontrak model Tren AG25/AG48 tidak berubah); yang
// tampil ke user adalah label utuh satu baris (whitespace-nowrap).
export const TREN_RANGE_LABELS: Record<"7H" | "14H", string> = { "7H": "7 hari", "14H": "14 hari" };

export const TREN_SAKLAR_AKTIF_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";

// Kepadatan Data-Dense Dashboard (arahan tambahan user 2026-12-02 11:38,
// dari skill UI/UX Pro Max --domain style "data-dense dashboard"):
// direkonsiliasi dengan pagar proyek — kepadatan dicapai lewat jarak &
// susunan panel (gap grid 8px, padding kartu 12px, skala jarak
// 8/12/16/24/32px, grid ringkasan melebar ke 3–4 kolom desktop), BUKAN
// dengan mengecilkan kontrol (sasaran sentuh tetap ≥44px, jarak antar
// kontrol ≥8px) atau teks (isi ≥14px, label kecil pendukung ≥12px).
// Salinan identik di server; dikunci tes AG55.
export const KEPADATAN_DATA_DENSE = {
  gapGridPx: 8,
  paddingKartuPx: 12,
  skalaJarakPx: [8, 12, 16, 24, 32],
  lantaiLabelPx: 12,
  lantaiTeksIsiPx: 14,
  sasaranSentuhPx: 44,
} as const;

// Audit UX keterbacaan 2026-12-02 23:03 (perbaikan presentasi murni,
// salinan identik di server; dikunci tes AG66):
// (1) tombol "Lihat detail" kartu Wawasan menempel di dasar kartu
//     (mt-auto + jarak atas lewat pt-3) supaya sejajar antar kartu
//     satu baris grid walau tinggi isi berbeda-beda;
// (2) susunan cincin langkah + ringkasan pada kartu Ringkasan Hari
//     Ini BERTUMPUK vertikal di layar HP (flex-col) dan baru
//     berdampingan mulai sm — di 390px kolom teks sempit ±200px
//     membuat baris aktivitas & angka berdesakan; bertumpuk memberi
//     teks lebar penuh. Angka, label, & isi tidak berubah.
export const WAWASAN_TOMBOL_DETAIL_CLASS = "mt-auto inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-1 pt-3 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

export const RINGKASAN_HARI_INI_LAYOUT_CLASS = "mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5";

// Hitung kontras WCAG 2.1 dari token (port dari kontras_glass_oled.py):
// warna efektif kaca = campuran isi kaca di atas latar menurut
// kepekatannya (alpha-compositing), lalu rasio kontras teks di atasnya.
export function temaParseWarna(w: string): { r: number; g: number; b: number; a: number } {
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(w);
  if (rgba) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] != null ? Number(rgba[4]) : 1 };
  const hex = w.replace("#", "");
  return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a: 1 };
}

export function temaCampurDiAtas(isi: string, latarHex: string): { r: number; g: number; b: number } {
  const f = temaParseWarna(isi);
  const b = temaParseWarna(latarHex);
  return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a) };
}

export function temaLuminansi(c: { r: number; g: number; b: number }): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

export function temaRasioKontras(teksHex: string, latarRgb: { r: number; g: number; b: number }): number {
  const lt = temaLuminansi(temaParseWarna(teksHex));
  const lb = temaLuminansi(latarRgb);
  return (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
}
