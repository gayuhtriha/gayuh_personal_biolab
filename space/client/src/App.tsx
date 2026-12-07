// Kerangka tipis aplikasi (WP-5, D174-G): dulu berkas ini 13.143 baris.
// Seluruh view-model kini di client/src/viewModels/, komponen di
// client/src/components/, dan isi tab di client/src/tabs/. Berkas ini
// hanya memuat cangkang App (keadaan tab, polling sinkron, header) dan
// merakit tab lewat AppTabsSwitch.
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import { AppTabsSwitch } from "./tabs/libC37";
import type { AppShell } from "./tabs/libC36";
import { syncRunBerjalanView } from "./viewModels/libC09";
import { syncHeaderStatusView } from "./viewModels/libC09";
import { fmtDateTimeId } from "./components/libC26";
import { SyncStatusRow } from "./components/libC26";
import { ARTIFACT_TITLE } from "./viewModels/libC08";
import { NAV_DOCK_ITEMS, NAV_DOCK_CLASS, NAV_ACTIVE_CLASS, NAV_ACTIVE_ICON_CLASS } from "./viewModels/libC07";
import { Activity, BookOpen, LayoutGrid, SlidersHorizontal, Sparkles, RefreshCw } from "lucide-react";
import type { Dash } from "./viewModels/libC01";
import { APP_HEADER_PILL_CLASS, APP_HEADER_PILL_TEXT, APP_HEADER_TITLE, TREN_DEFAULT_RANGE, trenAverage, trenStatsView, trenWindow } from "./viewModels/libC08";
import type { TrenRange } from "./viewModels/libC08";
import { useMutation } from "@tanstack/react-query";
import { fmtDateShort, fmtDayTick, setSnapshotRefYear, sleepHours, trendDots } from "./components/libC12";
import type { Glance } from "./components/libC12";
import type { Act, Day } from "./viewModels/libC01";
import { activitiesToday, todayJakartaClient } from "./components/libC11";
import { buildGlanceFallback } from "./components/libC19";
import { lifeEventMarkers } from "./components/libC10";

export function App() {
  const queryClient = useQueryClient();
  // Judul dokumen mengikuti nama artefak (A1: "Gayuh BioLab").
  useEffect(() => {
    document.title = ARTIFACT_TITLE;
  }, []);
  const [activeTab, setActiveTab] = useState<"dashboard" | "tren" | "chat" | "diagnostics" | "pengaturan" | "jurnal" | "lainnya">("dashboard");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Step v1.0: pemilih rentang Tren (7H/14H/28H) + filter kategori Aktivitas.
  const [trenRange, setTrenRange] = useState<TrenRange>(TREN_DEFAULT_RANGE);
  // Gelombang 2 (R8): grid rata-rata 14 hari terlipat secara default.
  const [rata14Open, setRata14Open] = useState(false);
  // Baris info ringan Rincian Harian: labelMakna yang diketuk pada sel
  // metrik ditampilkan di sini (A3).
  const [rincianInfo, setRincianInfo] = useState<string | null>(null);
  const [actFilter, setActFilter] = useState<"semua" | "lari" | "tenis" | "lainnya">("semua");

  // Penangkap error klien (Step 0.2, disaring Step 0.3): error JavaScript di
  // peramban dicatat ke tabel diagnostics lewat reportClientError (server
  // menyimpan 50 terakhir). HANYA error dari skrip aplikasi ini yang dicatat:
  // error dari ekstensi peramban (chrome-extension://, moz-extension://, …)
  // dan dari skrip origin lain disaring keluar, begitu juga "Script error."
  // buram tanpa nama berkas (lintas-origin, bukan skrip aplikasi ini).
  // Tes R06 mensyaratkan 0 error dalam 24 jam terakhir. Kegagalan pencatatan
  // sendiri diabaikan diam-diam agar tidak memicu error berantai.
  useEffect(() => {
    let lastMessage = "";
    let lastAt = 0;
    const report = (message: string, source: string) => {
      const now = Date.now();
      if (message === lastMessage && now - lastAt < 5000) return;
      lastMessage = message;
      lastAt = now;
      void api.reportClientError({ message: message.slice(0, 1000), source }).catch(() => undefined);
    };
    const EXTENSION_PREFIXES = ["chrome-extension://", "moz-extension://", "safari-extension://", "safari-web-extension://", "extension://"];
    const onError = (e: ErrorEvent) => {
      const filename = e.filename ?? "";
      if (filename && EXTENSION_PREFIXES.some((p) => filename.startsWith(p))) return;
      if (filename && !filename.startsWith(window.location.origin) && !filename.startsWith("blob:")) return;
      if (!filename && (!e.message || e.message === "Script error.")) return;
      report(e.message || "Error JavaScript tidak dikenal", filename ? `window.onerror · ${filename}:${e.lineno ?? 0}` : "window.onerror");
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason: unknown = e.reason;
      report(reason instanceof Error ? reason.message : String(reason), "unhandledrejection");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    if (selectedId != null) window.scrollTo({ top: 0 });
  }, [selectedId]);
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}) });
  const refreshPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (refreshPollRef.current) clearInterval(refreshPollRef.current);
  }, []);
  // Status run sinkron (Step 0.3): ditampilkan di samping tombol Perbarui dan
  // di Diagnostik. Selama run berjalan, dashboard ikut dimuat ulang berkala
  // sampai run berakhir selesai/gagal (maks ±10 menit, sweep server).
  const diagStatus = useQuery({ queryKey: ["diagnostics"], queryFn: () => api.getDiagnostics({}) });
  const latestSyncRun = (diagStatus.data?.runs ?? []).find((r) => r.kind === "refresh" || r.kind === "resync") ?? null;
  // Turunan keadaan berjalan TUNGGAL dari potret Diagnostik yang sama
  // (perbaikan hantu status 2026-12-03): hanya run refresh/resync
  // berstatus "berjalan" yang dihitung — dipakai polling, view-model
  // header, baris status, dan tombol Perbarui bersama-sama.
  const syncBerjalan = syncRunBerjalanView(diagStatus.data?.runs ?? []);
  const syncRunActive = syncBerjalan.runBerjalan;
  // U-B4 (D124-G): status sinkron LANGSUNG dari pipeline (sync_status.json
  // lewat action getSyncStatus) — sumber yang sama untuk header &
  // Diagnostik (query key "syncStatus" dipakai bersama). Polling 12
  // detik HANYA selama ada sinkron berjalan (status pipeline "berjalan"
  // atau run Space berjalan); berhenti sendiri begitu tidak ada yang
  // berjalan.
  const syncLive = useQuery({ queryKey: ["syncStatus"], queryFn: () => api.getSyncStatus({}) });
  const liveBerjalan = syncLive.data?.status === "berjalan";
  useEffect(() => {
    if (!syncRunActive && !liveBerjalan) return;
    const iv = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
    }, 12000);
    return () => clearInterval(iv);
  }, [syncRunActive, liveBerjalan, queryClient]);
  // U-B5: begitu status pipeline berubah dari "berjalan" ke selesai,
  // muat ulang dashboard & Diagnostik sekali agar ringkasan akhir yang
  // menetap dan snapshot tersimpan tampil tanpa muat ulang manual.
  const prevLiveStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const s = syncLive.data?.status ?? null;
    if (prevLiveStatusRef.current === "berjalan" && s !== null && s !== "berjalan") {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    }
    if (s !== null) prevLiveStatusRef.current = s;
  }, [syncLive.data?.status, queryClient]);

  const refresh = useMutation({
    mutationFn: async () => await api.refreshFromGarmin({}),
    onSuccess: (data) => {
      // Perbaikan hantu status 2026-12-03 (butir 3): pada cabang
      // spawned (run baru sungguhan lahir — taskId terisi), segarkan
      // Diagnostik + status sinkron SEKETIKA agar run terbaru yang
      // terbaca menyatu dengan run baru tanpa menunggu siklus polling
      // — jendela campuran penanda segar + catatan basi itulah yang
      // dulu menampilkan jam mulai run lama yang sudah selesai.
      if (data.taskId) {
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
      }
      // Data tiba asinkron via saveSnapshotByRef (agen refresh butuh beberapa menit).
      // Poll dashboard sampai generatedForDate benar-benar berubah dari yang
      // tampil saat tombol ditekan, maks ~10 menit — supaya tampilan berganti
      // dinamis tanpa perlu muat ulang manual.
      const beforeDate = dash.data?.meta?.generatedForDate ?? null;
      if (refreshPollRef.current) clearInterval(refreshPollRef.current);
      let ticks = 0;
      refreshPollRef.current = setInterval(() => {
        ticks += 1;
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        const current = queryClient.getQueryData<Dash>(["dashboard"])?.meta?.generatedForDate ?? null;
        if ((beforeDate && current && current !== beforeDate) || ticks >= 40) {
          if (refreshPollRef.current) clearInterval(refreshPollRef.current);
          refreshPollRef.current = null;
        }
      }, 15000);
    },
  });

  if (dash.isPending) {
    // Step v1.0: skeleton proporsional (tanpa geser tata letak) selama
    // muatan awal — bentuknya meniru header, dock, dan grid At a Glance.
    return (
      <div className="latar-glow min-h-screen">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto w-full max-w-[1360px] px-3.5 pt-4 sm:px-6 lg:px-8" aria-label="Memuat data Garmin">
          <div className="animate-pulse" aria-hidden>
            <div className="h-4 w-48 max-w-full rounded bg-[var(--surface)]" />
            <div className="mt-2 h-3 w-72 max-w-full rounded bg-[var(--surface)]" />
            <div className="mt-4 h-11 w-full max-w-2xl rounded-2xl bg-[var(--surface)]" />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="h-44 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)] sm:col-span-2" />
              <div className="h-44 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)] sm:col-span-2" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
              <div className="h-36 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
            </div>
            <div className="mt-4 h-56 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]" />
          </div>
          <p className="sr-only" role="status">Memuat data Garmin…</p>
        </main>
      </div>
    );
  }

  if (dash.error || !dash.data) {
    return (
      <div className="latar-glow min-h-screen">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="font-semibold text-[var(--text)]">Data belum bisa dimuat</p>
          <p className="mt-2 text-sm text-[var(--dim)]">Coba muat ulang sebentar lagi.</p>
          <button
            type="button"
            aria-label="Muat ulang data"
            onClick={() => void dash.refetch()}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#0f172a]"
          >
            Muat Ulang
          </button>
        </main>
      </div>
    );
  }

  const data = dash.data;
  // Tahun acuan label tanggal (Step 0.5c): tahun asOf snapshot ini.
  setSnapshotRefYear(data.snapshotAsOf ?? data.meta?.generatedForDate ?? null);
  const days = data.days;
  const today: Day | undefined = days[days.length - 1];
  const acts = data.activities;
  // Step 0.6b (AG09): aktivitas kartu Hari Ini = filter KETAT tanggal
  // mulai lokal == tanggal hari berjalan snapshot (generatedForDate);
  // SEMUA aktivitas hari itu tampil, bukan hanya satu yang terakhir.
  const todayActs = activitiesToday(acts, data.meta?.generatedForDate ?? "");
  // Step v1.0: filter kategori Aktivitas — Lari = kategori lari_jalan,
  // Tenis = raket_padel, Lainnya = semua kategori lain (termasuk null).
  const filteredActs = acts.filter((a) => {
    if (actFilter === "semua") return true;
    if (actFilter === "lari") return a.kategori === "lari_jalan";
    if (actFilter === "tenis") return a.kategori === "raket_padel";
    return a.kategori !== "lari_jalan" && a.kategori !== "raket_padel";
  });
  const ins = data.insights;
  const glance: Glance | null = data.atAGlance ?? (today ? buildGlanceFallback(days, today) : null);
  const selectedAct: Act | undefined = selectedId != null ? acts.find((a) => a.id === selectedId) : undefined;

  const chartDays = days.map((d) => ({
    ...d,
    tick: fmtDayTick(d.date),
    sleepH: sleepHours(d.sleepSeconds),
  }));
  // Titik kelengkapan per tanggal grafik, dicari dari label tick (angka
  // tanggal unik di dalam jendela 14 hari). Peta kini membawa BARIS HARI
  // utuh (tanggal + completeness) karena status BERJALAN dihitung saat
  // tampil dari tanggal baris vs hari ini klien (Step 0.5c B3).
  const completenessByTick = new Map(chartDays.map((d) => [d.tick, d as Day]));
  // Step 0.6b (AG11): baris titik kelengkapan grafik Tren dibangun helper
  // trendDots — tepat 14 entri, satu per tanggal, warna status M/S.
  const dotsByTick = new Map(trendDots(days, todayJakartaClient()).map((dot, i) => [chartDays[i]?.tick ?? dot.date, dot]));
  // Step 0.9 (D36): penanda Jurnal per label tick grafik Tren — dihitung
  // helper murni lifeEventMarkers dari blok lifeEvents tersimpan (null
  // pada snapshot lama → semua tanggal tanpa penanda).
  const lifeMarkersByTick = new Map(chartDays.map((d) => [d.tick, lifeEventMarkers(d.date, data.lifeEvents)]));
  // Tren (A4): irisan hari sesuai pemilih rentang 7H/14H (helper murni
  // trenWindow); label tooltip memuat label event Jurnal pada tanggal
  // bertanda; pita arsiran "Kebiasaan 28h" HRV dari rentangNormal
  // baseline pipeline; garis rata-rata per grafik = trenAverage jendela.
  const trenDays = trenWindow(chartDays, trenRange);
  // Garis rata-rata A4: satu nilai per grafik dari jendela terpilih.
  const avgSteps = trenAverage(trenDays.map((d) => d.steps));
  const avgSleepH = trenAverage(trenDays.map((d) => d.sleepH));
  const avgHrv = trenAverage(trenDays.map((d) => d.hrvLastNightAvg));
  const avgRhr = trenAverage(trenDays.map((d) => d.restingHeartRate));
  const avgStress = trenAverage(trenDays.map((d) => d.stressAvg));
  // Paket perbaikan 2026-12-02 (Bug 2): statistik footer di bawah grafik
  // dihitung dari irisan jendela yang SAMA (trenStatsView atas trenDays)
  // — saklar 7H/14H menggerakkan grafik + semua angka bersama.
  const trenStats = trenStatsView(trenDays);
  const avgBb = trenStats.rataBbMaks;
  const trenLabel = (l: unknown) => {
    const mk = lifeMarkersByTick.get(String(l));
    return mk?.adaEvent ? `Tanggal ${String(l)} · Jurnal: ${mk.labels.join(", ")}` : `Tanggal ${String(l)}`;
  };
  const hrvRentang = data.baselines?.metrik.hrv?.rentangNormal;
  const hrvBand = hrvRentang && hrvRentang.length >= 2 && hrvRentang[0] != null && hrvRentang[1] != null
    ? { min: Math.min(hrvRentang[0], hrvRentang[1]), max: Math.max(hrvRentang[0], hrvRentang[1]) }
    : null;
  // "Hari ini" menurut jam klien di Asia/Jakarta — acuan render BERJALAN
  // saat tampil & penanda SEMENTARA; dihitung sekali per render.
  const todayStrClient = todayJakartaClient();
  // Step 0.6a: blok config terpusat dari snapshot (label & ambang D5 v2);
  // null selama snapshot belum membawanya → helper memakai fallback.
  const dashConfig = data.config;
  // U-B4/U-B5 (D124-G): view-model status sinkron header dari status
  // pipeline langsung + gerbang tersimpan + run Space — fungsi yang
  // sama dipakai baris status dan Diagnostik (syncHeaderStatusView).
  const headerSyncVM = syncHeaderStatusView({
    live: syncLive.data ?? null,
    storedGate: data.syncGate,
    runBerjalan: syncBerjalan.runBerjalan,
    runStartedAt: syncBerjalan.runStartedAt,
    runTrigger: syncBerjalan.runTrigger,
    nowMs: Date.now(),
  });

  const stepRawPct = today?.steps != null && today?.stepGoal ? Math.round((today.steps / today.stepGoal) * 100) : 0;
  const stepPct = Math.min(100, stepRawPct);
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;

  const s: AppShell = { queryClient, activeTab, setActiveTab, selectedId, setSelectedId, trenRange, setTrenRange, rata14Open, setRata14Open, rincianInfo, setRincianInfo, actFilter, setActFilter, dash, refreshPollRef, diagStatus, latestSyncRun, syncBerjalan, syncRunActive, syncLive, liveBerjalan, prevLiveStatusRef, refresh, data, days, today, acts, todayActs, filteredActs, ins, glance, selectedAct, chartDays, completenessByTick, dotsByTick, lifeMarkersByTick, trenDays, avgSteps, avgSleepH, avgHrv, avgRhr, avgStress, trenStats, avgBb, trenLabel, hrvRentang, hrvBand, todayStrClient, dashConfig, headerSyncVM, stepRawPct, stepPct, ringR, ringC };
  return (
    <div className="latar-glow min-h-screen pb-10">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-[1360px] px-3.5 pt-4 tabular-nums sm:px-6 lg:px-8">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* Hotfix v1.0.1 (A1): judul aplikasi + pil kapsul Garmin API
                di sebelahnya; flex-wrap agar tidak pernah terpotong di
                HP/tablet/PC. */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-sm font-semibold text-[var(--text)]">{APP_HEADER_TITLE}</p>
              <span className={APP_HEADER_PILL_CLASS}>{APP_HEADER_PILL_TEXT}</span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--dim)]">
              {data.meta ? `Data per ${fmtDateShort(data.meta.generatedForDate)} · ${fmtDateShort(data.meta.rangeStart)} – ${fmtDateShort(data.meta.rangeEnd)} · Asia/Jakarta` : "Belum ada data"}
            </p>
          </div>

        </div>
        <div className="flex flex-wrap items-start gap-2">
          <SyncStatusRow freshness={data.freshness} latestRun={latestSyncRun} meta={data.meta} gate={data.syncGate} vm={headerSyncVM} />
          <button
            type="button"
            aria-label="Perbarui data dari Garmin"
            disabled={refresh.isPending || headerSyncVM.tombolNonaktif}
            onClick={() => refresh.mutate()}
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-1.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            <RefreshCw size={16} strokeWidth={1.5} className={refresh.isPending || headerSyncVM.keadaan === "berjalan" ? "animate-spin" : ""} aria-hidden />
            {refresh.isPending ? "Meminta sync…" : headerSyncVM.tombolLabel}
          </button>
        </div>
        {/* Paket status sinkron 2026-12-02: keterangan jujur tombol
            Perbarui — tombol ini mencatat permintaan; agen yang
            menjalankan sinkron manual Garmin lalu memuat hasilnya. */}
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
          Perbarui menarik data terbaru dari Garmin Connect lewat GitHub Actions & Cloudflare R2 lalu memuatnya otomatis.
        </p>
        {/* Paket status sinkron 2026-12-02: spanduk "sinkron tertinggal"
            berbasis jadwal DIHAPUS — salinan ini tanpa jadwal otomatis;
            selama gerbang terakhir lulus / lulus dengan peringatan tidak
            ada spanduk peringatan, cukup baris status di atas. */}
        {/* Banner blokir persisten (Step 0.5b, D22): tampil di semua
            tampilan header selama lastGate.blocked tidak null — data
            yang tampil adalah snapshot terakhir yang lulus gerbang. */}
        {data.lastGate?.blocked ? (
          <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--rose)]" role="alert" aria-label="Sinkron manual terakhir gagal di gerbang">
            <p className="text-sm font-semibold leading-snug text-[var(--rose)]">
              Sinkron manual terakhir gagal di gerbang — diblokir sejak {fmtDateTimeId(data.lastGate.blocked.since)} · {data.lastGate.blocked.testId} · {data.lastGate.blocked.reason}
              {data.lastGate.blocked.consecutive > 1 ? ` · ${data.lastGate.blocked.consecutive}× berturut-turut` : ""}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Data di bawah adalah snapshot terakhir yang lulus gerbang. Sinkron ditahan sampai blokir teratasi; tombol Perbarui tetap bisa dicoba.</p>
          </div>
        ) : null}
        {refresh.data ? (
          <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{refresh.data.message}</p>
        ) : null}
        {refresh.error ? (
          <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--rose)]" role="alert">Pembaruan gagal dimulai. Data terakhir tetap ditampilkan.</p>
        ) : null}


        {/* Step v1.0: dock navigasi aplikasi 5 item (semua viewport) —
            segmented gelap elegan, ikon Lucide garis tipis, tab aktif
            TANPA kapsul cyan (NAV_ACTIVE_CLASS, dibuktikan AG25). */}
        {!selectedAct ? (
        <nav className={`mt-4 ${NAV_DOCK_CLASS}`} role="tablist" aria-label="Navigasi utama">
          {NAV_DOCK_ITEMS.map((item) => {
            const active = item.id === "lainnya"
              ? activeTab === "lainnya" || activeTab === "diagnostics" || activeTab === "pengaturan"
              : activeTab === item.id;
            const Icon = item.icon === "LayoutGrid" ? LayoutGrid
              : item.icon === "Activity" ? Activity
              : item.icon === "Sparkles" ? Sparkles
              : item.icon === "BookOpen" ? BookOpen
              : SlidersHorizontal;
            const ariaLabel = item.id === "dashboard" ? "Lihat dashboard Garmin"
              : item.id === "tren" ? "Buka tab Tren dan Aktivitas"
              : item.id === "chat" ? "Buka chat AI tentang data saya"
              : item.id === "jurnal" ? "Buka tab Jurnal kejadian hidup"
              : "Buka tab Lainnya: Rekor, Pengaturan, dan Diagnostik";
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={ariaLabel}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-micro font-semibold leading-tight transition sm:flex-row sm:gap-1.5 sm:text-compact ${active ? NAV_ACTIVE_CLASS : "text-[#94a3b8] hover:bg-white/10 hover:text-[#f8fafc]"}`}
              >
                <span className={`inline-flex ${active ? NAV_ACTIVE_ICON_CLASS : ""}`} aria-hidden>
                  <Icon size={18} strokeWidth={1.5} />
                </span>
                {item.label}
              </button>
            );
          })}
        </nav>
        ) : null}

        <AppTabsSwitch s={s} />
      </main>
    </div>
  );
}
