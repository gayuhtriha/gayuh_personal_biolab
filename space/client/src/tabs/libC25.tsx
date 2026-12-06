// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 25 dari 38; perilaku identik, hanya struktur berkas.
import { AlertTriangle, ChevronDown, RefreshCw, Search, Send, Sparkles, Stethoscope, Zap } from "lucide-react";
import { FIELDS } from "../viewModels/libC01";
import type { Dash } from "../viewModels/libC01";
import type { LifeEventRequest, LifeEvents } from "../components/libC10";
import { SUGGESTED_GROUPS, SUGGESTED_QUESTIONS, renderRichText } from "../components/libC20";
import type { ChatSupportData } from "../components/libC20";
import { EvidenceCard } from "../components/libC21";
import { DIRECT_UNVERIFIED_LABEL, DIRECT_WEB_SEARCH_LABEL, LoggerPenjelasCard, ThinkingLevelControl, answerOriginLabel } from "../components/libC22";
import { LoggerMemoriDrawer } from "../components/libC23";
import { useChatPanel } from "../components/libC24";

export function ChatViewMain({ s }: { s: ReturnType<typeof useChatPanel> }) {
  const { onCatatLab, history, activeEvidence, streamState, cachedPair, scrollRef, messages, ask, busy, clear, send } = s;
  return (<>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-[var(--text)]"><Sparkles size={18} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Tanya AI tentang data saya</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Jawaban dari data Garmin asli kamu dengan 3 layer: 14 hari terakhir untuk harian, agregat bulanan untuk tren, dan database historis lengkap (sejak Okt 2026) untuk pertanyaan tanggal/rekor spesifik. Bukan diagnosis medis.</p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            aria-label="Hapus riwayat chat dan mulai percakapan baru"
            disabled={clear.isPending || busy}
            onClick={() => clear.mutate()}
            className="shrink-0 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {clear.isPending ? "Menghapus…" : "Mulai baru"}
          </button>
        ) : null}
      </div>

      {/* Suggested questions — selalu terlihat saat kosong, jadi chip kecil saat sudah ada chat */}
      {messages.length === 0 ? (
        <div className="border-b border-[var(--border)] bg-[var(--surface2)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text)]">Coba tanyakan:</p>
          <div className="mt-2 space-y-2">
            {SUGGESTED_GROUPS.map((g) => (
              <div key={g.label} className="flex flex-wrap items-center gap-1.5">
                <span className="w-14 shrink-0 text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">{g.label}</span>
                {g.questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-label={`Tanya: ${q}`}
                    disabled={busy}
                    onClick={() => send(q)}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {/* Step 0.10 (B8): chip pintas ke panel Catatan Medis tab
                Jurnal — hanya mengarahkan, TIDAK menyimpan dari chat. */}
            {onCatatLab ? (
              <button
                type="button"
                aria-label="Catat hasil lab — buka panel Catatan Medis di tab Jurnal"
                onClick={onCatatLab}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent)]"
              >
                <Stethoscope size={13} strokeWidth={1.5} aria-hidden /> Catat hasil lab
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div ref={scrollRef} className="min-h-[220px] flex-1 overflow-y-auto px-3 py-3 lg:max-h-[560px]" aria-live="polite" aria-label="Riwayat percakapan">
        {history.isPending ? (
          <p className="py-8 text-center text-sm text-[var(--dim)]">Memuat percakapan…</p>
        ) : messages.length === 0 ? (
          <div className="py-6 text-center">
            <p className="flex justify-center" aria-hidden><span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--accent)] ring-1 ring-[var(--border)]"><Sparkles size={18} strokeWidth={1.5} /></span></p>
            <p className="mt-2 text-sm font-medium text-[var(--text)]">Halo! Saya bisa menjelaskan pola dari data Garmin kamu.</p>
            <p className="mx-auto mt-1 max-w-[260px] text-xs leading-relaxed text-[var(--dim)]">Tanya soal tidur, kenapa HRV turun, kesiapan lari hari ini, atau bandingkan aktivitasmu — saya jawab pakai angka &amp; tanggal konkret dari datamu.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((m) => {
              // v0.10.2c: catatan asal jawaban di bawah tiap jawaban
              // assistant (dari kolom origin tersimpan; pesan lama
              // tanpa origin → label null → tanpa catatan, tidak
              // ditebak).
              const originLabel = m.role === "assistant" ? answerOriginLabel(m.origin) : null;
              return (
              <li key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[86%] rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-sm text-[#0f172a]"
                      : "max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
                  }
                >
                  {m.role === "assistant" ? (
                    <>
                      <p className="mb-1 text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Jawaban</p>
                      {/* WP-1: label wajib pencarian web tampil MENCOLOK
                          pada balasan Direct Gemini yang dibuat dengan
                          pencarian web aktif (labelnya juga tertanam di
                          teks tersimpan oleh server). */}
                      {m.content.includes("[Label pencarian web:") ? (
                        <p className="mb-2 rounded-lg bg-amber-500/20 px-2.5 py-2 text-xs font-semibold leading-relaxed text-amber-200 ring-1 ring-amber-400/60" role="note">{DIRECT_WEB_SEARCH_LABEL}</p>
                      ) : null}
                      <div className="space-y-1">{renderRichText(m.content)}</div>
                      {/* Gelombang 5: SATU baris sumber terlipat dari
                          jejak pemeriksa angka (metadata tersimpan,
                          bukan teks pesan) + ringkasan pemeriksaan. */}
                      {m.jejakBaris ? (
                        <details className="mt-2 border-t border-[var(--border)] pt-1.5">
                          <summary className="cursor-pointer text-2xs font-semibold text-[var(--accent)]">Bukti &amp; sumber angka</summary>
                          <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{m.jejakBaris}</p>
                          {m.cekRingkasan ? (
                            <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">
                              Diperiksa: {m.cekRingkasan.cocok} angka cocok, {m.cekRingkasan.dikoreksi} dikoreksi
                              {m.cekRingkasan.diblokir > 0 ? `, ${m.cekRingkasan.diblokir} ditahan` : ""}
                              {m.cekRingkasan.takTertelusur > 0 ? `, ${m.cekRingkasan.takTertelusur} tidak dapat dipastikan` : ""}
                            </p>
                          ) : null}
                        </details>
                      ) : null}
                    </>
                  ) : (
                    <p className="leading-relaxed">{m.content}</p>
                  )}
                  <p className={`mt-1.5 text-xs ${m.role === "user" ? "text-[#0f172a]/70" : "text-[var(--dim)]"}`}>
                    {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(m.createdAt))}
                    {originLabel ? <span> · {originLabel}</span> : null}
                  </p>
                </div>
              </li>
              );
            })}
            {cachedPair ? (
              <>
                <li className="flex justify-end">
                  <div className="max-w-[86%] rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-sm text-[#0f172a]">
                    <p className="leading-relaxed">{cachedPair.question}</p>
                  </div>
                </li>
                <li className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]">
                    {cachedPair.webSearch ? (
                      <p className="mb-2 rounded-lg bg-amber-500/20 px-2.5 py-2 text-xs font-semibold leading-relaxed text-amber-200 ring-1 ring-amber-400/60" role="note">{DIRECT_WEB_SEARCH_LABEL}</p>
                    ) : null}
                    <div className="space-y-1">{renderRichText(cachedPair.answer)}</div>
                    <p className="mt-1.5 text-micro text-[var(--dim)]">{answerOriginLabel(cachedPair.origin) ? `${answerOriginLabel(cachedPair.origin)} · ` : ""}tersimpan di sesi ini</p>
                  </div>
                </li>
              </>
            ) : null}
            {/* Patch v0.10.2: kartu bukti & kausalitas instan — tampil
                sinkron saat kirim ditekan, tepat di atas indikator
                proses AI / bubble streaming. */}
            {activeEvidence && (busy || cachedPair) ? (
              <li className="flex justify-start">
                <EvidenceCard evidence={activeEvidence} />
              </li>
            ) : null}
            {streamState ? (
              <li className="flex justify-start">
                <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)]">
                  {/* WP-1: draf stream SELALU berstatus belum terverifikasi;
                      status terverifikasi hanya untuk teks yang sudah
                      melewati pemeriksa angka server (di riwayat). */}
                  <p className="mb-2 rounded-lg bg-amber-500/20 px-2.5 py-2 text-xs font-semibold leading-relaxed text-amber-200 ring-1 ring-amber-400/60" role="status">{DIRECT_UNVERIFIED_LABEL}</p>
                  {streamState.webSearch ? (
                    <p className="mb-2 rounded-lg bg-amber-500/20 px-2.5 py-2 text-xs font-semibold leading-relaxed text-amber-200 ring-1 ring-amber-400/60" role="note">{DIRECT_WEB_SEARCH_LABEL}</p>
                  ) : null}
                  {streamState.text ? (
                    <div className="space-y-1">{renderRichText(streamState.text)}</div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[var(--dim)]"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" /> Menghubungi Gemini langsung…</span>
                  )}
                  {/* v0.10.2c: asal jalur terlihat sejak jawaban mulai mengalir */}
                  <p className="mt-1.5 text-micro text-[var(--dim)]">{streamState.originLabel}</p>
                </div>
              </li>
            ) : ask.isPending ? (
              <li className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-[var(--surface2)] px-3.5 py-2.5 text-sm text-[var(--dim)] ring-1 ring-[var(--border)]">
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" /> AI sedang menganalisis data Garmin kamu…</span>
                </div>
              </li>
            ) : null}
          </ul>
        )}
      </div>

  </>);
}

export function ChatViewInput({ s }: { s: ReturnType<typeof useChatPanel> }) {
  const { variant, onCatatLab, loggerData, input, setInput, inputError, setInputError, unhinged, showAdvanced, setShowAdvanced, geminiSettings, changeThinkingLevel, toggleUnhinged, pendingId, routeNotice, messages, ask, busy, send, routeBadge } = s;
  return (<>
      {messages.length > 0 ? (
        <div className="border-t border-[var(--border)] px-3 py-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Pertanyaan lanjutan">
            {SUGGESTED_QUESTIONS.slice(0, 3).map((q) => (
              <button
                key={q}
                type="button"
                aria-label={`Tanya lanjutan: ${q}`}
                disabled={busy}
                onClick={() => send(q)}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
            {onCatatLab ? (
              <button
                type="button"
                aria-label="Catat hasil lab — buka panel Catatan Medis di tab Jurnal"
                onClick={onCatatLab}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent)]"
              >
                <Stethoscope size={12} strokeWidth={1.5} aria-hidden /> Catat hasil lab
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="sticky bottom-0 border-t border-white/20 bg-[#020617]/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[20px]">
        <button
          type="button"
          aria-expanded={showAdvanced}
          aria-label={`${showAdvanced ? "Tutup" : "Buka"} pengaturan lanjutan chat`}
          onClick={() => setShowAdvanced((v) => !v)}
          className="mb-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-1 text-xs font-semibold text-[var(--dim)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Pengaturan lanjutan
          <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${showAdvanced ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {showAdvanced ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="w-full text-2xs leading-relaxed text-[var(--dim)]">Mode santai, kedalaman berpikir, dan jalur jawaban — tidak perlu diubah untuk pemakaian biasa.</span>
        {/* Patch v0.10.1: pil toggle Unhinged (ikon Lucide Zap, zero
            emoji; kelas OFF/ON & label status persis model server
            unhingedPillModel — dibuktikan tes AG32). */}
          <button
            type="button"
            aria-pressed={unhinged}
            aria-label={unhinged ? "Matikan mode Unhinged" : "Aktifkan mode Unhinged — persona fun, eksplorasi eksternal bebas, tanpa batasan sampel non-medis"}
            onClick={toggleUnhinged}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${unhinged ? "bg-amber-500/15 text-amber-300 border-amber-500/40" : "bg-slate-800/70 text-slate-400 border-slate-700/60"}`}
          >
            <Zap className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden /> Unhinged
          </button>
          {/* Patch v0.10.2b: saklar berpikir Low|Med|High tepat di
              samping pil Unhinged (state bersama dengan Pengaturan). */}
          <ThinkingLevelControl level={geminiSettings.thinkingLevel} onChange={changeThinkingLevel} />
          {/* v0.10.2c: penanda jalur PERSISTEN — jalur jawaban aktif
              selalu terlihat di bar kontrol, bukan hanya terkubur di
              Pengaturan. */}
          <span
            role="status"
            aria-label={`Jalur jawaban Tanya AI: ${routeBadge.label}, ${routeBadge.detail}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${routeBadge.dotClass}`} aria-hidden />
            <span className="font-semibold text-[var(--text)]">{routeBadge.label}</span>
            <span aria-hidden>·</span>
            <span>{routeBadge.detail}</span>
          </span>
          {unhinged ? (
            <span role="status" className="text-2xs font-medium text-amber-600 dark:text-amber-300">Mode Unhinged aktif — fun, bebas eksternal & tanpa batas</span>
          ) : null}
        </div>
        ) : null}
        {routeNotice ? (
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--amber)]" role="status">
            <AlertTriangle size={13} strokeWidth={1.5} className="shrink-0" aria-hidden /> {routeNotice}
          </p>
        ) : null}
        {pendingId ? (
          <p className="mb-2 flex items-center gap-2 text-xs text-[var(--dim)]" role="status">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
            <Search size={14} strokeWidth={1.5} className="shrink-0" aria-hidden /> Sedang mencari di database historis lengkap (Layer 3)… jawaban dengan angka &amp; tanggal aslinya akan muncul di chat begitu selesai.
          </p>
        ) : null}
        {inputError ? <p className="mb-2 text-xs text-[var(--rose)]" role="alert">{inputError}</p> : null}
        {ask.error && !inputError ? <p className="mb-2 text-xs text-[var(--rose)]" role="alert">Terjadi gangguan saat menghubungi AI. Data kamu tetap aman — coba lagi ya.</p> : null}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">Tulis pertanyaan tentang data Garmin kamu</label>
          <textarea
            {...FIELDS.askAi.question}
            id="chat-input"
            value={input}
            onChange={(e) => { setInput(e.target.value); if (inputError) setInputError(null); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Tanya tentang tidur, HRV, lari…"
            rows={2}
            disabled={busy}
            className="min-h-[44px] min-w-0 flex-1 resize-none rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--text)] ring-1 ring-[var(--border)] placeholder:text-[var(--dim)] disabled:opacity-60"
          />
          <button
            type="button"
            aria-label="Kirim pertanyaan ke AI"
            disabled={busy || !input.trim()}
            onClick={() => send()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {busy ? <RefreshCw size={16} strokeWidth={1.5} className="animate-spin" aria-hidden /> : <Send size={16} strokeWidth={1.5} aria-hidden />}
            <span className="ml-1.5">Kirim</span>
          </button>
        </div>
        <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">AI menjelaskan pola data &amp; memberi saran umum gaya hidup/latihan. Jika ada keluhan kesehatan, konsultasikan ke tenaga medis. Enter untuk kirim · Shift+Enter baris baru · {input.length}/1000</p>
      </div>
      {variant === "page" && loggerData ? (
        <LoggerMemoriDrawer lifeEvents={loggerData.lifeEvents} requests={loggerData.requests} snapshotAsOf={loggerData.snapshotAsOf} />
      ) : null}
  </>);
}

export function ChatPanel({ variant = "panel", contextPill, onCatatLab, support, loggerData }: { variant?: "panel" | "page"; contextPill?: string | null; onCatatLab?: () => void; support?: ChatSupportData | null; loggerData?: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null } | null } = {}) {
  const s = useChatPanel({ variant, contextPill, onCatatLab, support, loggerData });
  return (
    <div className={variant === "page" ? "mx-auto w-full max-w-3xl" : undefined}>
      {variant === "page" && contextPill ? (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-2xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]" role="status">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
          {contextPill}
        </p>
      ) : null}
      {variant === "page" && loggerData ? <LoggerPenjelasCard /> : null}
    <section aria-label="Tanya AI tentang data saya" className="flex h-full flex-col overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]">
      <ChatViewMain s={s} />
      <ChatViewInput s={s} />
    </section>
    </div>
  );
}

export type Freshness = NonNullable<Dash["freshness"]>;

export type SyncRunLite = { status: string; label: string; startedAt: string; message?: string | null; trigger?: string | null } | null;
