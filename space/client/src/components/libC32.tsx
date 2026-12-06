// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 32 dari 38; perilaku identik, hanya struktur berkas.
import { useRef, useState, type ClipboardEvent as ReactClipboardEvent } from "react";
import { ClipboardPaste, Eye, EyeOff, Zap } from "lucide-react";
import { GEMINI_BASE_URL_STORAGE_KEY, GEMINI_CUSTOM_MODEL_VALUE, GEMINI_DEFAULT_BASE_URL, GEMINI_MODEL_PRESETS, buildGeminiDirectUrl, geminiDirectHostAllowed, readGeminiApiKey, readGeminiDirectSettings, removeGeminiApiKey, saveGeminiApiKey, saveGeminiBaseUrl, saveGeminiModelSelection, saveGeminiThinkingLevel, saveGeminiWebSearch } from "./libC21";
import type { GeminiDirectSettings, GeminiThinkingLevel } from "./libC21";
import { ThinkingLevelControl, chatRouteBadgeModel } from "./libC22";

// ---------- Patch v0.10.2: Jalur Chat Kilat (Direct Gemini API) ----------
// Kunci API Gemini milik pengguna disimpan HANYA di localStorage
// peramban ini — tidak pernah dikirim ke action Space mana pun, tidak
// disimpan di database/snapshot/workspace, dan tidak dicatat log.
// Alur pengaturan server (config terpusat) tetap bebas kunci.
export function GeminiKeySection() {
  const [savedKey, setSavedKey] = useState<string | null>(() => readGeminiApiKey(window.localStorage));
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  // Perbaikan bug "tidak bisa paste": kolom type="password" di dalam
  // webview/iframe aplikasi sering tidak memunculkan menu Tempel saat
  // tekan-lama dan sebagian keyboard menolak paste ke kolom password.
  // Karena itu kolom ini bisa ditampilkan sebagai teks biasa (toggle
  // mata), punya handler onPaste eksplisit, dan tombol "Tempel" yang
  // membaca clipboard langsung.
  const [showKey, setShowKey] = useState(false);
  const keyInputRef = useRef<HTMLInputElement | null>(null);
  const handleKeyPaste = (e: ReactClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData?.getData("text") ?? "";
    if (!text) return;
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? start;
    setDraft(draft.slice(0, start) + text + draft.slice(end));
  };
  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setNote("Clipboard kosong — salin dulu kunci API Gemini dari Google AI Studio, lalu tekan Tempel lagi.");
        return;
      }
      setDraft(text.trim());
      setNote("Kunci ditempel dari clipboard. Tekan \"Simpan kunci\" untuk menyimpannya di peramban ini.");
      keyInputRef.current?.focus();
    } catch {
      setShowKey(true);
      setNote("Peramban menolak membaca clipboard secara langsung. Kolom kunci sudah ditampilkan sebagai teks biasa — tekan lama kolomnya, lalu pilih Tempel.");
      keyInputRef.current?.focus();
    }
  };
  // Patch v0.10.2b: pengaturan model/base URL/pencarian web/level
  // berpikir — semuanya localStorage peramban ini saja, aturan keamanan
  // yang sama persis dengan kunci (tidak pernah ke server/snapshot).
  const [settings, setSettings] = useState<GeminiDirectSettings>(() => readGeminiDirectSettings(window.localStorage));
  const [customDraft, setCustomDraft] = useState<string>(() => readGeminiDirectSettings(window.localStorage).customModelId);
  const [baseUrlDraft, setBaseUrlDraft] = useState<string>(() => window.localStorage.getItem(GEMINI_BASE_URL_STORAGE_KEY) ?? "");
  const refreshSettings = () => setSettings(readGeminiDirectSettings(window.localStorage));
  const saveKey = () => {
    const t = draft.trim();
    if (!t) {
      setNote("Tempel kunci API Gemini dulu — atau biarkan kosong untuk tetap memakai jalur AI bawaan.");
      return;
    }
    saveGeminiApiKey(window.localStorage, t);
    setSavedKey(readGeminiApiKey(window.localStorage));
    setDraft("");
    setNote("Kunci tersimpan di peramban ini. Tanya AI sekarang memakai jalur kilat langsung ke Google Gemini.");
  };
  const removeKey = () => {
    removeGeminiApiKey(window.localStorage);
    setSavedKey(null);
    setNote("Kunci dihapus dari peramban ini. Tanya AI kembali ke jalur AI bawaan.");
  };
  const changeModelSelection = (selection: string) => {
    saveGeminiModelSelection(window.localStorage, selection, customDraft);
    refreshSettings();
  };
  const changeCustomModel = (value: string) => {
    setCustomDraft(value);
    saveGeminiModelSelection(window.localStorage, settings.selection, value);
    refreshSettings();
  };
  const changeBaseUrl = (value: string) => {
    setBaseUrlDraft(value);
    saveGeminiBaseUrl(window.localStorage, value);
    refreshSettings();
  };
  const changeWebSearch = (enabled: boolean) => {
    saveGeminiWebSearch(window.localStorage, enabled);
    refreshSettings();
  };
  const changeThinking = (level: GeminiThinkingLevel) => {
    saveGeminiThinkingLevel(window.localStorage, level);
    refreshSettings();
  };
  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
        <Zap size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Jalur Chat Kilat (Direct Gemini API)
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Opsional: dengan kunci API Gemini milikmu sendiri, Tanya AI mengirim konteks data ringkas yang sama <strong className="text-[var(--text)]">langsung dari peramban ini ke Google Gemini</strong> (streaming kata demi kata + pencarian Google adaptif bila aktif) — tanpa perantara server Space. Kunci hanya disimpan di localStorage peramban ini dan tidak pernah meninggalkan peramban kecuali ke Google; kunci tidak pernah dikirim ke action Space, database, snapshot, atau log. Bila jalur langsung gagal (jaringan/kuota), chat otomatis kembali ke jalur AI bawaan — Tanya AI memberi tahu pengalihan itu dan menandai jawabannya &ldquo;via jalur bawaan&rdquo;, sedangkan jawaban jalur kilat bertanda &ldquo;via Direct Gemini&rdquo;.
      </p>
      {/* WP-1 (D170-G): kotak informasi privasi yang JUJUR — perbedaan
          Free Tier vs Paid Tier wajib diketahui sebelum kunci dipakai,
          karena jalur ini mengirim konteks kesehatan ringkas ke Google. */}
      <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--amber)]" role="note" aria-label="Informasi privasi Direct Gemini: perbedaan paket gratis dan berbayar">
        <p className="text-xs font-semibold text-[var(--text)]">Sebelum memakai: privasi kunci Gemini kamu</p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          <strong className="text-[var(--text)]">Paket gratis (Free Tier):</strong> pertanyaanmu, konteks data kesehatan ringkas yang dikirim bersamanya, dan jawaban Gemini <strong className="text-[var(--text)]">dapat dipakai Google</strong> untuk mengembangkan dan meningkatkan layanannya — jadi jangan anggap isinya privat penuh.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          <strong className="text-[var(--text)]">Paket berbayar (Paid Tier):</strong> Google menyatakan data yang dikirim lewat API berbayar <strong className="text-[var(--text)]">tidak dipakai untuk mengembangkan produknya</strong> (tanpa penyimpanan untuk pelatihan — sering disebut Zero Data Retention).
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Mana yang berlaku untukmu tergantung jenis kunci API yang kamu tempel dari Google AI Studio / Google Cloud — aplikasi ini tidak bisa melihat jenis paket kunci kamu.</p>
      </div>
      {/* v0.10.2c: lencana status jalur yang jelas (model yang sama
          dengan penanda persisten di bar kontrol Tanya AI). */}
      {(() => {
        const badge = chatRouteBadgeModel({ hasKey: savedKey != null, modelId: settings.modelId, thinkingLevel: settings.thinkingLevel });
        return (
          <p className="mt-3" role="status" aria-label={`Status jalur chat: ${badge.label}, ${badge.detail}`}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-medium text-[var(--text)] ring-1 ring-[var(--border)]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${badge.dotClass}`} aria-hidden />
              <strong>{badge.label}</strong>
              <span aria-hidden>·</span>
              <span className="text-[var(--dim)]">{badge.detail}</span>
            </span>
          </p>
        );
      })()}
      <label className="mt-3 block text-xs font-medium text-[var(--text)]">
        Kunci API Gemini
        <span className="mt-1 flex gap-2">
          <input
            ref={keyInputRef}
            type={showKey ? "text" : "password"}
            autoComplete="off"
            aria-label="Kunci API Gemini pribadi — disimpan hanya di peramban ini"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={handleKeyPaste}
            placeholder={savedKey ? "Tempel kunci baru untuk mengganti" : "Tempel kunci API Gemini"}
            className="block min-h-[44px] min-w-0 flex-1 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
          <button
            type="button"
            aria-label="Tempel kunci API Gemini dari clipboard"
            onClick={pasteFromClipboard}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            <ClipboardPaste size={16} strokeWidth={1.5} aria-hidden /> Tempel
          </button>
          <button
            type="button"
            aria-label={showKey ? "Sembunyikan kunci API Gemini yang sedang diketik" : "Tampilkan kunci API Gemini yang sedang diketik"}
            aria-pressed={showKey}
            onClick={() => setShowKey((v) => !v)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {showKey ? <EyeOff size={16} strokeWidth={1.5} aria-hidden /> : <Eye size={16} strokeWidth={1.5} aria-hidden />}
          </button>
        </span>
      </label>
      <p className="mt-1 text-2xs text-[var(--dim)]">Salin kunci dari Google AI Studio, lalu tekan tombol Tempel — atau tekan lama kolomnya dan pilih Tempel. Ikon mata menampilkan kunci sebagai teks biasa bila menu Tempel tidak muncul.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label="Simpan kunci API Gemini di peramban ini"
          onClick={saveKey}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#0f172a]"
        >
          Simpan kunci
        </button>
        {savedKey ? (
          <button
            type="button"
            aria-label="Hapus kunci API Gemini dari peramban ini"
            onClick={removeKey}
            className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            Hapus kunci
          </button>
        ) : null}
      </div>
      {note ? <p className="mt-2 text-xs text-[var(--dim)]" role="status">{note}</p> : null}

      {/* Patch v0.10.2b: model, base URL, pencarian web & level berpikir
          jalur kilat — semua tersimpan hanya di localStorage peramban
          ini, sama seperti kunci di atas. */}
      <div className="mt-4 border-t border-[var(--border)] pt-4">
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          Pengaturan model di bawah juga tersimpan <strong className="text-[var(--text)]">hanya di localStorage peramban ini</strong> — tidak pernah dikirim ke action Space, database, atau snapshot.
        </p>
        <label className="mt-3 block text-xs font-medium text-[var(--text)]">
          Model Gemini
          <select
            aria-label="Model Gemini untuk jalur chat kilat"
            value={settings.selection}
            onChange={(e) => changeModelSelection(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {GEMINI_MODEL_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
            <option value={GEMINI_CUSTOM_MODEL_VALUE}>Custom (Model ID lain)</option>
          </select>
        </label>
        {settings.selection === GEMINI_CUSTOM_MODEL_VALUE ? (
          <label className="mt-3 block text-xs font-medium text-[var(--text)]">
            Model ID custom
            <input
              type="text"
              autoComplete="off"
              aria-label="Model ID Gemini custom untuk jalur chat kilat"
              value={customDraft}
              onChange={(e) => changeCustomModel(e.target.value)}
              placeholder="cth. gemini-4-hydrogen"
              className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
        ) : null}
        <label className="mt-3 block text-xs font-medium text-[var(--text)]">
          Base URL API (opsional)
          <input
            type="text"
            autoComplete="off"
            aria-label="Base URL API Gemini untuk jalur chat kilat"
            value={baseUrlDraft}
            onChange={(e) => changeBaseUrl(e.target.value)}
            placeholder={GEMINI_DEFAULT_BASE_URL}
            className="mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
          />
        </label>
        <p className="mt-1 text-xs text-[var(--dim)]">Kosongkan untuk memakai base URL bawaan Google. URL permintaan: {buildGeminiDirectUrl(settings.baseUrl, settings.modelId)}</p>
        {!geminiDirectHostAllowed(settings.baseUrl) ? (
          <p className="mt-1 text-xs font-medium text-[var(--amber)]" role="note">Base URL ini bukan alamat Google resmi, jadi jalur chat kilat tidak akan mengirim kunci API dan data kesehatanmu ke sana — pertanyaan akan dijawab lewat jalur bawaan.</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
            <input
              type="checkbox"
              aria-label="Aktifkan pencarian web Google pada jalur chat kilat"
              checked={settings.webSearch}
              onChange={(e) => changeWebSearch(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
            Pencarian web Google (tools google_search)
          </label>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text)]">
            Level berpikir
            <ThinkingLevelControl level={settings.thinkingLevel} onChange={changeThinking} />
          </span>
        </div>
      </div>
    </div>
  );
}
