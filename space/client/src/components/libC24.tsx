// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 24 dari 38; perilaku identik, hanya struktur berkas.
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { LifeEventRequest, LifeEvents } from "./libC10";
import type { ChatSupportData, MatchedEvidence } from "./libC20";
import { extractQueryEvidence, geminiDirectHostAllowed, readGeminiApiKey, readGeminiDirectSettings, saveGeminiThinkingLevel } from "./libC21";
import type { GeminiDirectSettings, GeminiThinkingLevel } from "./libC21";
import { CHAT_FALLBACK_NOTICE, CHAT_HISTORY_LIMIT, CHAT_ORIGIN_BAWAAN, answerOriginLabel, buildDirectGeminiRequest, chatOriginForDirect, chatRouteBadgeModel, createGeminiSseParser, directGeminiRetryVariants, getCachedChatEntry, putCachedChatAnswer, thinkingLevelOnUnhingedToggle } from "./libC22";

export function useChatPanel({ variant = "panel", contextPill, onCatatLab, support, loggerData }: { variant?: "panel" | "page"; contextPill?: string | null; onCatatLab?: () => void; support?: ChatSupportData | null; loggerData?: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null } | null } = {}) {
  const queryClient = useQueryClient();
  const history = useQuery({ queryKey: ["chatHistory"], queryFn: () => api.getChatHistory({}) });
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  // Patch v0.10.1: mode Unhinged — state UI per sesi chat saja (TIDAK
  // disimpan ke snapshot/DB); diteruskan ke askAi sebagai argumen
  // `unhinged`. Model pil (kelas OFF/ON + label status) adalah salinan
  // identik konstanta server unhingedPillModel; dibuktikan tes AG32.
  const [unhinged, setUnhinged] = useState(false);
  // Penataan UI/UX: kontrol teknis chat (mode santai, kedalaman
  // berpikir, jalur jawaban) tersembunyi di "Pengaturan lanjutan".
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Patch v0.10.2b: pengaturan Direct Gemini (model, base URL, pencarian
  // web, level berpikir) — state bersama yang persisten di localStorage
  // peramban ini; kontrol segmen Low|Med|High di bar kontrol memakai
  // state yang sama dengan seksi Direct Gemini di Pengaturan.
  const [geminiSettings, setGeminiSettings] = useState<GeminiDirectSettings>(() => readGeminiDirectSettings(window.localStorage));
  const changeThinkingLevel = (level: GeminiThinkingLevel) => {
    saveGeminiThinkingLevel(window.localStorage, level);
    setGeminiSettings((s) => ({ ...s, thinkingLevel: level }));
  };
  const toggleUnhinged = () => {
    const next = !unhinged;
    setUnhinged(next);
    // Menyalakan Unhinged menurunkan level berpikir ke "low";
    // mematikannya tidak mengubah level.
    const nl = thinkingLevelOnUnhingedToggle(geminiSettings.thinkingLevel, next);
    if (nl !== geminiSettings.thinkingLevel) changeThinkingLevel(nl);
  };
  const [pendingId, setPendingId] = useState<string | null>(null);
  // v0.10.2c: penanda jalur — apakah kunci Direct Gemini tersimpan di
  // peramban ini (NILAI kunci tidak pernah masuk state; hanya
  // keberadaannya) + pemberitahuan halus saat jalur direct gagal dan
  // pertanyaan dialihkan ke jalur bawaan.
  const [directKeyPresent, setDirectKeyPresent] = useState<boolean>(() => readGeminiApiKey(window.localStorage) != null);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  // Patch v0.10.2: bukti kausalitas instan (dihitung SINKRON di klien
  // saat tombol kirim ditekan — kartu tampil sebelum AI menjawab),
  // status streaming jalur Direct Gemini, dan pasangan Q&A yang
  // dipulihkan dari cache sesi (tanpa memanggil model).
  const [activeEvidence, setActiveEvidence] = useState<MatchedEvidence | null>(null);
  const [streamState, setStreamState] = useState<{ question: string; text: string; originLabel: string; webSearch: boolean } | null>(null);
  const [cachedPair, setCachedPair] = useState<{ question: string; answer: string; origin: string; webSearch: boolean } | null>(null);
  const pendingCacheRef = useRef<{ question: string; mode: "Default" | "Unhinged"; asOf: string | null; modelId: string; thinkingLevel: string } | null>(null);
  const answeredRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = history.data?.messages ?? [];

  const ask = useMutation({
    mutationFn: async (q: string) => await api.askAi({ question: q, history: messages.slice(-CHAT_HISTORY_LIMIT).map((m) => ({ role: m.role, content: m.content })), unhinged }),
    onSuccess: (data) => {
      setInput("");
      setInputError(null);
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
      if (data.pendingHistoryQuery) setPendingId(data.pendingHistoryQuery.requestId);
      // Patch v0.10.2: simpan jawaban sukses ke cache sesi (jawaban
      // placeholder Layer-3 TIDAK di-cache — jawabannya belum final).
      const pc = pendingCacheRef.current;
      if (pc && !data.pendingHistoryQuery && data.answer) {
        putCachedChatAnswer(window.sessionStorage, { question: pc.question, mode: pc.mode, asOf: pc.asOf, modelId: pc.modelId, thinkingLevel: pc.thinkingLevel, answer: data.answer, at: Date.now(), origin: CHAT_ORIGIN_BAWAAN });
      }
      pendingCacheRef.current = null;
    },
    onError: () => {
      pendingCacheRef.current = null;
      setInputError("Gagal mengirim pertanyaan. Coba lagi sebentar.");
    },
  });

  const busy = ask.isPending || streamState != null;

  // Layer 3: tunggu hasil query historis, lalu minta jawaban final dari hasil itu
  const historyPoll = useQuery({
    queryKey: ["historyResult", pendingId],
    queryFn: () => api.getHistoryResult({ requestId: pendingId ?? "" }),
    enabled: pendingId != null,
    refetchInterval: pendingId ? 3000 : false,
  });
  const answerHist = useMutation({
    mutationFn: async (rid: string) => await api.answerFromHistory({ requestId: rid }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
      setPendingId(null);
    },
    onError: () => {
      setPendingId(null);
    },
  });
  useEffect(() => {
    if (pendingId && historyPoll.data?.status === "done" && answeredRef.current !== pendingId) {
      answeredRef.current = pendingId;
      answerHist.mutate(pendingId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId, historyPoll.data?.status]);
  useEffect(() => {
    if (!pendingId) return;
    const t = setTimeout(() => setPendingId(null), 240000);
    return () => clearTimeout(t);
  }, [pendingId]);

  const clear = useMutation({
    mutationFn: async () => await api.clearChat({}),
    onSuccess: () => {
      setActiveEvidence(null);
      setCachedPair(null);
      setRouteNotice(null);
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
    },
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, ask.isPending, streamState?.text, cachedPair]);

  // Patch v0.10.2 — jalur Direct Gemini: kunci dibaca dari localStorage
  // peramban ini; konteks + instruksi sistem disiapkan server TANPA
  // kunci (getGeminiChatBundle); stream SSE dibaca bertahap ke bubble
  // jawaban; kegagalan APA PUN jatuh ke jalur askAi bawaan — sejak
  // v0.10.2c dengan pemberitahuan halus (CHAT_FALLBACK_NOTICE), bukan
  // lagi senyap.
  const sendDirect = async (text: string, apiKey: string, settings: GeminiDirectSettings) => {
    // v0.10.2c: label asal untuk bubble streaming + catatan tersimpan;
    // `directFailed` membedakan kegagalan jalur direct (→ pemberitahuan
    // halus) dari pengalihan Layer 3 yang memang dirancang ke jalur
    // bawaan (tanpa pemberitahuan kegagalan).
    const originLabel = answerOriginLabel(chatOriginForDirect(settings.modelId)) ?? "via Direct Gemini";
    let directFailed = true;
    setStreamState({ question: text, text: "", originLabel, webSearch: settings.webSearch });
    try {
      // Pengetatan keamanan: kunci & konteks kesehatan TIDAK pernah
      // dikirim ke host selain Google resmi — base URL kustom non-Google
      // menghentikan jalur Direct sebelum fetch apa pun (jatuh ke
      // jalur bawaan + pemberitahuan, seperti kegagalan direct lain).
      if (!geminiDirectHostAllowed(settings.baseUrl)) {
        throw new Error("base URL Direct bukan host Google resmi — pengiriman dibatalkan");
      }
      const bundle = await api.getGeminiChatBundle({ question: text, unhinged });
      if (bundle.needsHistoryQuery) {
        directFailed = false;
        throw new Error("pertanyaan riwayat panjang — jalur bawaan");
      }
      const req = buildDirectGeminiRequest({
        apiKey,
        systemInstruction: bundle.systemInstruction,
        contextText: bundle.contextText,
        history: messages.slice(-CHAT_HISTORY_LIMIT).map((m) => ({ role: m.role, content: m.content })),
        question: text,
        isUnhinged: unhinged,
        settings,
      });
      // Patch v0.10.2b: tangga kompatibilitas HTTP 400 — 400 pada satu
      // varian mencoba varian berikutnya (tanpa thinkingConfig, lalu
      // juga tanpa tools); keberhasilan varian mana pun mengalir &
      // tersimpan persis seperti keberhasilan percobaan pertama.
      const variants = directGeminiRetryVariants(req);
      let full = "";
      let streamed = false;
      for (let i = 0; i < variants.length; i++) {
        const variant = variants[i];
        if (!variant) continue;
        const res = await fetch(variant.url, { method: "POST", headers: variant.headers, body: JSON.stringify(variant.body) });
        if ((res.status === 400 || res.status === 404) && i < variants.length - 1) continue;
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const parser = createGeminiSseParser();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const piece = parser.push(decoder.decode(value, { stream: true }));
          if (piece) {
            full += piece;
            setStreamState({ question: text, text: full, originLabel, webSearch: settings.webSearch });
          }
        }
        const tail = parser.flush();
        if (tail) {
          full += tail;
          setStreamState({ question: text, text: full, originLabel, webSearch: settings.webSearch });
        }
        streamed = true;
        break;
      }
      if (!streamed) throw new Error("tangga kompatibilitas HTTP 400 habis");
      const answer = full.trim();
      if (!answer) throw new Error("respons kosong");
      // SI-72 (D167-G): jalur Direct Gemini TIDAK memproses logger —
      // protokol Logger Konteks hanya berjalan lewat askAi yang
      // terkelola server (bundel Direct tidak memuat protokolnya),
      // supaya teks persepsi tidak pernah keluar ke API eksternal.
      // WP-1 (D170-G) — TAHAN KOMIT TAMPILAN AKHIR: teks mentah hasil
      // stream TIDAK PERNAH diberi status terverifikasi dan TIDAK
      // PERNAH masuk cache. Bubble stream tetap berlabel "Belum
      // terverifikasi" selama langkah ini berjalan; hanya teks yang
      // dikembalikan saveDirectChatExchange — yang di server sudah
      // melewati pemeriksa angka yang ada (terapkanCekAngka) sebelum
      // disimpan — yang boleh tampil sebagai jawaban final (lewat
      // riwayat chat) dan masuk cache sesi.
      const savedDirect = await api.saveDirectChatExchange({ question: text, answer, modelId: settings.modelId, webSearchUsed: settings.webSearch });
      const checkedAnswer = savedDirect.assistantMessage.content;
      const pc = pendingCacheRef.current;
      if (pc) putCachedChatAnswer(window.sessionStorage, { question: pc.question, mode: pc.mode, asOf: pc.asOf, modelId: pc.modelId, thinkingLevel: pc.thinkingLevel, answer: checkedAnswer, at: Date.now(), origin: chatOriginForDirect(settings.modelId), webSearch: settings.webSearch });
      pendingCacheRef.current = null;
      setStreamState(null);
      setInput("");
      void queryClient.invalidateQueries({ queryKey: ["chatHistory"] });
    } catch {
      setStreamState(null);
      // v0.10.2c: fallback TIDAK lagi senyap — pengguna diberi tahu
      // halus bahwa jawaban berikut datang lewat jalur bawaan (jawaban
      // tersimpannya sendiri ber-origin "bawaan").
      if (directFailed) setRouteNotice(CHAT_FALLBACK_NOTICE);
      ask.mutate(text);
    }
  };

  const send = (q?: string) => {
    const text = (q ?? input).trim();
    if (!text) {
      setInputError("Tulis pertanyaan dulu ya, atau pilih contoh pertanyaan di atas.");
      return;
    }
    if (text.length > 1000) {
      setInputError("Pertanyaan terlalu panjang (maks 1000 karakter).");
      return;
    }
    setInputError(null);
    setRouteNotice(null);
    // Patch v0.10.2: deteksi kausalitas deterministik SINKRON — kartu
    // bukti dirender seketika, sebelum jalur AI mana pun berjalan.
    const mode: "Default" | "Unhinged" = unhinged ? "Unhinged" : "Default";
    const asOf = support?.snapshotAsOf ?? null;
    setActiveEvidence(support ? extractQueryEvidence(text, support) : null);
    setCachedPair(null);
    // Patch v0.10.2b: pengaturan direct dibaca segar dari localStorage
    // (Pengaturan bisa saja mengubahnya di tab lain) dan menyelaraskan
    // state kontrol berpikir; kunci cache sesi memuat model + level
    // berpikir agar pergantian keduanya tidak menyajikan jawaban basi.
    const settingsNow = readGeminiDirectSettings(window.localStorage);
    if (settingsNow.thinkingLevel !== geminiSettings.thinkingLevel || settingsNow.modelId !== geminiSettings.modelId) {
      setGeminiSettings(settingsNow);
    }
    const cachedEntry = getCachedChatEntry(window.sessionStorage, text, mode, asOf, settingsNow.modelId, settingsNow.thinkingLevel);
    if (cachedEntry) {
      setCachedPair({ question: text, answer: cachedEntry.answer, origin: cachedEntry.origin, webSearch: cachedEntry.webSearch });
      setInput("");
      return;
    }
    pendingCacheRef.current = { question: text, mode, asOf, modelId: settingsNow.modelId, thinkingLevel: settingsNow.thinkingLevel };
    const apiKey = readGeminiApiKey(window.localStorage);
    // v0.10.2c: segarkan penanda jalur dari keadaan localStorage
    // TERKINI (kunci bisa saja baru disimpan/dihapus di Pengaturan).
    setDirectKeyPresent(apiKey != null);
    if (apiKey) {
      void sendDirect(text, apiKey, settingsNow);
      return;
    }
    ask.mutate(text);
  };

  // v0.10.2c: penanda jalur persisten bar kontrol — model & level
  // berpikir mengikuti state pengaturan direct terkini; keberadaan
  // kunci disegarkan setiap kali pertanyaan dikirim.
  const routeBadge = chatRouteBadgeModel({ hasKey: directKeyPresent, modelId: geminiSettings.modelId, thinkingLevel: geminiSettings.thinkingLevel });

  return { variant, contextPill, onCatatLab, support, loggerData, queryClient, history, input, setInput, inputError, setInputError, unhinged, setUnhinged, showAdvanced, setShowAdvanced, geminiSettings, setGeminiSettings, changeThinkingLevel, toggleUnhinged, pendingId, setPendingId, directKeyPresent, setDirectKeyPresent, routeNotice, setRouteNotice, activeEvidence, setActiveEvidence, streamState, setStreamState, cachedPair, setCachedPair, pendingCacheRef, answeredRef, scrollRef, messages, ask, busy, historyPoll, answerHist, clear, sendDirect, send, routeBadge };
}
