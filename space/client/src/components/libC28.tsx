// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 28 dari 38; perilaku identik, hanya struktur berkas.
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { CompletenessSummary, DiagData, DiagTest } from "../viewModels/libC01";
import type { LiveProbeResult } from "../viewModels/libC05";
import { analisisKeadaanView } from "../viewModels/libC06";
import { syncGateStatusView, syncHeaderStatusView, syncRunBerjalanView } from "../viewModels/libC09";
import { setSnapshotRefYear } from "./libC12";
import { fmtDateTimeId, fmtDurationMs, triggerLabel } from "./libC26";
import type { DiagRun } from "./libC26";

export function useDiagnosticsPanel() {
  const queryClient = useQueryClient();
  const diag = useQuery({ queryKey: ["diagnostics"], queryFn: () => api.getDiagnostics({}) });
  // U-B4/U-B5 (D124-G): status sinkron langsung pipeline — query key
  // yang sama dengan header ("syncStatus"), view-model yang sama
  // (syncHeaderStatusView): satu sumber status, tanpa cabang.
  const syncLiveDiag = useQuery({ queryKey: ["syncStatus"], queryFn: () => api.getSyncStatus({}) });
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [resyncDays, setResyncDays] = useState("3");
  const [keyDate, setKeyDate] = useState("");
  // Pengaturan kesegaran & durasi (Step 0.4): string kosong = pakai nilai
  // tersimpan dari server sampai user mengetik.
  const [greenH, setGreenH] = useState("");
  const [yellowH, setYellowH] = useState("");
  const [durWarn, setDurWarn] = useState("");
  const [confirmAccept, setConfirmAccept] = useState(false);
  // Step 0.5 v2.3: konfirmasi dua langkah untuk pembatalan jawaban
  // konfirmasi kelengkapan (per tanggal) dan rollback kalibrasi.
  const [undoConfirmDate, setUndoConfirmDate] = useState<string | null>(null);
  const [rollbackConfirm, setRollbackConfirm] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  // Selama ada run yang berjalan, muat ulang Diagnostik tiap 15 detik agar
  // status run (berjalan → selesai/gagal) terlihat tanpa muat ulang manual.
  const anyRunActive = (diag.data?.runs ?? []).some((r) => r.status === "berjalan");
  useEffect(() => {
    if (!anyRunActive) return;
    const iv = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    }, 15000);
    return () => clearInterval(iv);
  }, [anyRunActive, queryClient]);

  const stopPoll = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  };

  const runAll = useMutation({
    mutationFn: async () => await api.runSpaceTests({ includeRunnerSelfTest: false }),
    onSuccess: () => {
      // D186-G Bagian 1(b): runSpaceTests sejak WP-5/D174-G HANYA
      // membaca arsip tersimpan (tidak menjalankan ulang tes) — notifikasi
      // lama "Tes Space selesai dijalankan" mengklaim sebaliknya dan
      // DIHAPUS. Yang ditampilkan adalah arsip terakhir yang tersimpan.
      setNotice("Menampilkan hasil tes Space terakhir yang tersimpan (arsip) — tes tidak dijalankan ulang dari sini. Untuk pemeriksaan segar, pakai tombol “Periksa sekarang” di Cek Kesehatan Runtime Space (Hidup).");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Hasil tes tersimpan gagal dimuat: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const selfTest = useMutation({
    mutationFn: async () => await api.runSpaceTests({ includeRunnerSelfTest: true }),
    onSuccess: () => {
      // D186-G: sama seperti runAll — uji runner (X01) juga tidak
      // dijalankan ulang dari sini; status X01 di bawah berasal dari
      // arsip terakhir, bukan uji yang baru saja berjalan.
      setNotice("Menampilkan arsip tersimpan — uji runner (X01) tidak dijalankan ulang dari sini; status X01 di bawah berasal dari arsip terakhir.");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Arsip uji runner gagal dimuat: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  // D186-G Bagian 1(a): pemeriksaan hidup — tombol "Periksa sekarang"
  // memanggil action runLiveRuntimeProbe({}) (kontrak tetap Diagnostics
  // Supervisor: { ok, ranAt, checks: [{ id, nama, status, detail }] },
  // terdaftar di server/src/domains/diagnostics.ts). Action dieksekusi
  // segar di runtime Space dan menyimpan hasil + ranAt nyata di
  // penyimpanan Diagnostik (field liveProbe) — hasil sesi ini ditampilkan
  // langsung, dan hasil tersimpan dibaca kembali dari getDiagnostics
  // sesudah muat ulang.
  const [liveProbeSesi, setLiveProbeSesi] = useState<LiveProbeResult | null>(null);
  const [liveProbeGagal, setLiveProbeGagal] = useState<string | null>(null);
  const runLiveProbe = useMutation({
    mutationFn: async () => await api.runLiveRuntimeProbe({}),
    onSuccess: (data) => {
      setLiveProbeSesi(data);
      setLiveProbeGagal(null);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setLiveProbeGagal(e instanceof Error ? e.message : "coba lagi sebentar lagi."),
  });
  const rerunPipeline = useMutation({
    mutationFn: async () => await api.rerunPipelineTests({}),
    onSuccess: (data) => {
      setNotice(data.message);
      if (!data.started) return;
      const before = queryClient.getQueryData<DiagData>(["diagnostics"])?.pipelineTests?.ranAt ?? null;
      stopPoll();
      let ticks = 0;
      pollRef.current = setInterval(() => {
        ticks += 1;
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        const cur = queryClient.getQueryData<DiagData>(["diagnostics"])?.pipelineTests?.ranAt ?? null;
        if ((cur && cur !== before) || ticks >= 40) stopPoll();
      }, 15000);
    },
    onError: (e) => setNotice(`Tes pipeline gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  const resync = useMutation({
    mutationFn: async (days: number) => await api.resyncRecentDays({ days }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Sinkron ulang gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const saveKeyDate = useMutation({
    mutationFn: async (date: string) => await api.setKeyExpiryDate({ date }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Tanggal kedaluwarsa key gagal disimpan: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const saveSettings = useMutation({
    mutationFn: async (s: { greenHours: number; yellowHours: number; durationWarnMinutes: number }) => await api.saveFreshnessSettings(s),
    onSuccess: (data) => {
      // D187-G Bagian 2 (E-35): saveFreshnessSettings kini SINKRON —
      // "Tersimpan" hanya bila server mengembalikan versi baru dari
      // config_store.py; tanpa versi baru, tidak ada klaim tersimpan.
      const versi = (data as { versionBaru?: unknown }).versionBaru;
      setNotice(typeof versi === "number"
        ? `Tersimpan — ambang kesegaran kini versi v${versi}. Ambang yang aktif berubah seketika; snapshot baru menerbitkannya.`
        : "Perubahan kesegaran tidak bisa dipastikan tersimpan — periksa versi di Pengaturan (Status Konfigurasi).");
      setGreenH("");
      setYellowH("");
      setDurWarn("");
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => setNotice(`Perubahan kesegaran gagal disimpan: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const acceptDrop = useMutation({
    mutationFn: async () => await api.acceptRecordDrop({}),
    onSuccess: (data) => {
      setNotice(data.message);
      setConfirmAccept(false);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Penerimaan penurunan gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  // Step 0.5 v2.3: aksi kelengkapan berbasis run agen (jawaban konfirmasi,
  // pembatalannya, dan keputusan kalibrasi) — semua mengubah data lewat
  // completeness.py di pipeline; Diagnostik menyegarkan diri lewat polling
  // run yang sudah ada.
  const answerConfirmation = useMutation({
    mutationFn: async (v: { date: string; penanda: string; jawaban: "benar tidur pendek" | "jam dilepas tengah malam" | "jam dicas" | "acara malam" | "sakit di rumah" }) => await api.answerConfirmation(v),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Jawaban konfirmasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const undoConfirmation = useMutation({
    mutationFn: async (date: string) => await api.undoConfirmation({ date }),
    onSuccess: (data) => {
      setNotice(data.message);
      setUndoConfirmDate(null);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Pembatalan konfirmasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const applyCalibration = useMutation({
    mutationFn: async (id: number) => await api.applyCalibration({ id }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Persetujuan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const rejectCalibration = useMutation({
    mutationFn: async (id: number) => await api.rejectCalibration({ id }),
    onSuccess: (data) => {
      setNotice(data.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Penolakan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });
  const rollbackCalibration = useMutation({
    mutationFn: async () => await api.rollbackCalibration({}),
    onSuccess: (data) => {
      setNotice(data.message);
      setRollbackConfirm(false);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setNotice(`Pembatalan kalibrasi gagal dimulai: ${e instanceof Error ? e.message : "coba lagi sebentar lagi."}`),
  });

  const pipeline = diag.data?.pipelineTests ?? null;
  // D186-G Bagian 1(a): hasil probe hidup tersimpan (field liveProbe di
  // respons getDiagnostics, ditulis action runLiveRuntimeProbe) — null
  // bila belum pernah dipicu; yang tampil bila null hanyalah hasil sesi
  // ini (liveProbeSesi).
  const liveProbeTersimpan = diag.data?.liveProbe ?? null;
  const liveProbe: LiveProbeResult | null = liveProbeSesi ?? liveProbeTersimpan;
  const spaceRun = diag.data?.spaceRun ?? null;
  const clientErrors = diag.data?.clientErrors ?? [];
  const runs = diag.data?.runs ?? [];
  const keyInfo = diag.data?.keyInfo ?? { expiryDate: null, daysRemaining: null };
  const syncGate = diag.data?.syncGate ?? null;
  // U-B4/U-B5: view-model status langsung untuk banner gerbang &
  // "Salin hasil" — dihitung dari sumber yang sama dengan header.
  // Turunan berjalan tunggal yang sama dengan header (syncRunBerjalanView).
  const berjalanDiag = syncRunBerjalanView(runs);
  const liveViewDiag = syncHeaderStatusView({
    live: syncLiveDiag.data ?? null,
    storedGate: syncGate,
    runBerjalan: berjalanDiag.runBerjalan,
    runStartedAt: berjalanDiag.runStartedAt,
    runTrigger: berjalanDiag.runTrigger,
    nowMs: Date.now(),
  });
  const liveGateAktif = liveViewDiag.keadaan === "berjalan" || liveViewDiag.keadaan === "selesai";
  const syncLog = diag.data?.syncLog ?? [];
  // Step 0.4b: catatan percobaan simpan snapshot lewat jalur referensi.
  const saveRecords = diag.data?.saveRecords ?? [];
  // Step 0.5: ringkasan kelengkapan harian dari snapshot terakhir (pipeline).
  const completenessSummary: CompletenessSummary | null = diag.data?.completenessSummary ?? null;
  // Step 0.4: pengaturan ambang, flag retry-gagal, dan gerbang terakhir.
  const settings = diag.data?.settings ?? { greenHours: 6, yellowHours: 24, durationWarnMinutes: 8 };
  // Step 0.6a: blok config terpusat tersimpan & status permintaan
  // pengaturan terakhir (pola agen) — untuk kartu kesegaran & Salin hasil.
  const storedConfig = diag.data?.config ?? null;
  const settingsRequest = diag.data?.settingsRequest ?? null;
  // Step 0.9 (D36): permintaan Jurnal yang menunggu dieksekusi agen —
  // daftarnya tampil di sini (dan di tab Jurnal).
  const lifeEventRequests = diag.data?.lifeEventRequests ?? [];
  const pendingJurnal = lifeEventRequests.filter((r) => r.status === "menunggu");
  // Step 0.10: permintaan rekam medis yang menunggu dieksekusi agen —
  // daftarnya tampil di sini (dan di panel Catatan Medis tab Jurnal).
  const healthRecordRequests = diag.data?.healthRecordRequests ?? [];
  const pendingMedis = healthRecordRequests.filter((r) => r.status === "menunggu");
  const failedAfterRetry = diag.data?.failedAfterRetry ?? null;
  const lastGate = diag.data?.lastGate ?? null;
  // Step 0.5b: asOf snapshot terakhir yang tersimpan (D19) — tampil di
  // "Salin hasil".
  const snapshotAsOf = diag.data?.snapshotAsOf ?? null;
  // Gelombang 5: keadaan bahan chat AI (baca-saja) — ukuran konteks
  // padat, pola penghubung, kecocokan asOf konteks vs snapshot, dan
  // nilai tengah waktu jawab dari catatan waktu tersimpan.
  const konteksChatDiag = diag.data?.konteksChat ?? null;
  const penghubungRingkasan = diag.data?.penghubungRingkasan ?? null;
  // Gelombang agen ke-10 (D92-G): baris keadaan analisis pasca-olahraga
  // baca-saja dari blok tersimpan (teks awam via analisisKeadaanView).
  const analisisKeadaanVM = analisisKeadaanView(diag.data?.analisisKeadaan ?? null);
  const chatContextAsOf = diag.data?.chatContextAsOf ?? null;
  const konteksAsOfCocok = diag.data?.konteksAsOfCocok ?? null;
  const waktuJawab = diag.data?.waktuJawab ?? null;
  // Step 0.6b (D27): versi skema kontrak snapshot tersimpan — baris
  // "Skema snapshot: v{n}" di "Salin hasil" bila tersedia.
  const snapshotSchemaVersion = diag.data?.schemaVersion ?? null;
  // Tahun acuan label tanggal (Step 0.5c): tahun asOf snapshot tersimpan.
  setSnapshotRefYear(snapshotAsOf);
  // Step 0.5b (D22): label status gerbang TIGA nilai + baris blokir
  // persisten — dipakai banner Diagnostik (selalu baris pertama) dan
  // "Salin hasil" (baris status gerbang selalu mendahului ringkasan tes,
  // jadi ringkasan tidak pernah terbaca "0 FAIL" tanpa konteks blokir).
  const gateStatusLabel = lastGate == null
    ? null
    : lastGate.status === "blokir" || lastGate.blocked != null
      ? "BLOKIR"
      : lastGate.status === "lulus_dengan_peringatan" || lastGate.status === "peringatan"
        ? "LULUS DENGAN PERINGATAN"
        : "LULUS";
  const blockedLine = lastGate?.blocked
    ? `Sinkron DIBLOKIR sejak ${fmtDateTimeId(lastGate.blocked.since)} · ${lastGate.blocked.testId} · ${lastGate.blocked.reason}${lastGate.blocked.consecutive > 1 ? ` · ${lastGate.blocked.consecutive}× berturut-turut` : ""}`
    : null;
  // Hotfix insiden S01: hasil tes pipeline dari run sinkron terakhir yang
  // diblokir gerbang (tersimpan lewat saveBlockedRunTests dari
  // sync_status.json); null selama belum ada run diblokir tercatat.
  const blockedRunTests = diag.data?.blockedRunTests ?? null;
  // Kartu jalan keluar G01: gerbang terakhir diblokir G01, ada daftar record
  // hilang, dan penurunan belum diterima.
  const g01Missing = lastGate && !lastGate.acceptedDrop
    && (lastGate.blokirGagal ?? []).some((b) => b.includes("G01"))
    && lastGate.missingRecords
    && (lastGate.missingRecords.dates.length > 0 || lastGate.missingRecords.activityIds.length > 0)
    ? lastGate.missingRecords
    : null;
  const durWarnMs = settings.durationWarnMinutes * 60000;
  const runDurationMs = (r: DiagRun): number | null => {
    if (!r.finishedAt) return null;
    const d = Date.parse(r.finishedAt) - Date.parse(r.startedAt);
    return Number.isFinite(d) && d >= 0 ? d : null;
  };
  const keyWarn = keyInfo.daysRemaining != null && keyInfo.daysRemaining <= 14;
  // Banner BLOKIR hanya bila sinkron TERAKHIR yang diblokir (daftar log
  // terurut terbaru dulu) — sinkron sukses sesudahnya menutup banner.
  const latestBlocked = syncLog[0] && syncLog[0].status === "gagal" && syncLog[0].gate === "blokir" ? syncLog[0] : null;
  const clientErrors24h = clientErrors.filter((e) => {
    const ts = Date.parse(e.at);
    return Number.isFinite(ts) && Date.now() - ts <= 24 * 3600 * 1000;
  });
  // X01 (uji runner) ditampilkan terpisah dan TIDAK masuk hitungan ringkasan.
  const x01 = (spaceRun?.results ?? []).find((r) => r.id === "X01") ?? null;
  const allResults: DiagTest[] = [...(pipeline?.results ?? []), ...(spaceRun?.results ?? [])].filter((r) => r.id !== "X01");
  const counts = {
    pass: allResults.filter((r) => r.status === "PASS").length,
    warn: allResults.filter((r) => r.status === "WARN").length,
    fail: allResults.filter((r) => r.status === "FAIL").length,
    skip: allResults.filter((r) => r.status === "SKIP").length,
  };
  const lastRunAt = [pipeline?.ranAt, spaceRun?.ranAt].filter((x): x is string => !!x).sort().pop() ?? null;

  const buildReport = (): string => {
    const lines: string[] = [];
    lines.push("HASIL TES DIAGNOSTIK — Gayuh Garmin Health Base");
    lines.push(`Disalin: ${fmtDateTimeId(new Date().toISOString())}`);
    // Step 0.5b: status gerbang tiga nilai + blokir + asOf selalu di atas
    // ringkasan tes — ringkasan tidak pernah berdiri sendiri tanpa status
    // blokirnya.
    lines.push(`Status gerbang terakhir: ${lastGate ? `${gateStatusLabel} (sync ${lastGate.syncId ? `#${lastGate.syncId}` : "—"}, ${fmtDateTimeId(lastGate.at)})` : "belum ada"}`);
    if (blockedLine) lines.push(blockedLine);
    lines.push(`asOf snapshot terakhir: ${snapshotAsOf ? fmtDateTimeId(snapshotAsOf) : "belum tercatat (snapshot sebelum Step 0.5b)"}`);
    if (snapshotSchemaVersion != null) lines.push(`Skema snapshot: v${snapshotSchemaVersion}`);
    lines.push(`Ringkasan: ${counts.pass} PASS · ${counts.warn} WARN · ${counts.fail} FAIL · ${counts.skip} SKIP`);
    lines.push(`Uji runner: ${x01 ? `X01 ${x01.status} (sengaja gagal — tidak dihitung dalam ringkasan)` : "belum dijalankan"}`);
    lines.push(`Error klien 24 jam terakhir: ${clientErrors24h.length} (tersimpan ${clientErrors.length} error terakhir, maks 50)`);
    lines.push(completenessSummary
      ? `Kelengkapan data (aturan ${completenessSummary.ruleVersion}): MALAM LENGKAP ${completenessSummary.countsMalam.LENGKAP} · PARSIAL ${completenessSummary.countsMalam.PARSIAL} · KOSONG ${completenessSummary.countsMalam.KOSONG} · BERJALAN ${completenessSummary.countsMalam.BERJALAN} — SIANG PENUH ${completenessSummary.countsSiang.PENUH} · STANDAR ${completenessSummary.countsSiang.STANDAR} · PARSIAL ${completenessSummary.countsSiang.PARSIAL} · KOSONG ${completenessSummary.countsSiang.KOSONG} · BERJALAN ${completenessSummary.countsSiang.BERJALAN} (total ${completenessSummary.totalDays} hari) · perlu konfirmasi ${completenessSummary.confirmationQueue.length} hari`
      : "Kelengkapan data: belum ada — menunggu snapshot dengan data kelengkapan v2.3");
    lines.push("");
    lines.push("== SINKRON & KEAMANAN KEY (Step 0.3) ==");
    lines.push(syncGateStatusView(syncGate).diagText);
    if (syncLiveDiag.data?.tersedia) lines.push(`Status sinkron langsung (sync_status.json): ${liveViewDiag.diagText}`);
    for (const p of syncGate?.peringatan ?? []) lines.push(`  PERINGATAN (snapshot tetap terbit): ${p}`);
    for (const b of syncGate?.blokirGagal ?? []) lines.push(`  BLOKIR: ${b}`);
    lines.push(`Key Garmin: kedaluwarsa ${keyInfo.expiryDate ?? "belum diatur"} · sisa ${keyInfo.daysRemaining != null ? `${keyInfo.daysRemaining} hari` : "tidak diketahui"}${keyWarn ? " · PERINGATAN: ≤ 14 hari" : ""} (key tersimpan di penyimpanan kredensial Muse, tidak pernah tampil di UI)`);
    lines.push("");
    lines.push("== KESEGARAN & STATUS SINKRON (Step 0.4) ==");
    lines.push(`Pengaturan: badge hijau ≤ ${settings.greenHours} jam · kuning ≤ ${settings.yellowHours} jam · merah di atasnya · WARN durasi > ${settings.durationWarnMinutes} menit`);
    lines.push(storedConfig
      ? `Config terpusat (Step 0.6a): versi ${storedConfig.version} · sumber ${storedConfig.source} · diperbarui ${fmtDateTimeId(storedConfig.updatedAt)} — ambang di atas dibaca dari config.kesegaran`
      : "Config terpusat (Step 0.6a): belum tersimpan — snapshot terakhir belum membawa blok config; ambang dari cermin settings Space");
    lines.push(`Permintaan pengaturan terakhir: ${settingsRequest ? `${settingsRequest.kind === "reset" ? "reset default" : "perubahan"} · status ${settingsRequest.status} · dibuat ${fmtDateTimeId(settingsRequest.createdAt)}${settingsRequest.message ? ` · ${settingsRequest.message}` : ""}` : "tidak ada"}`);
    lines.push(`Permintaan Jurnal (Step 0.9): ${lifeEventRequests.length ? `${pendingJurnal.length} menunggu dari ${lifeEventRequests.length} tercatat` : "tidak ada"}`);
    lines.push(`Permintaan Rekam Medis (Step 0.10): ${healthRecordRequests.length ? `${pendingMedis.length} menunggu dari ${healthRecordRequests.length} tercatat` : "tidak ada"}`);
    for (const r of pendingJurnal) {
      lines.push(`  - [MENUNGGU] ${r.kind === "hapus" ? `hapus event #${r.eventId ?? "—"}` : `${r.label ?? r.tipe ?? "catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`} · dicatat ${fmtDateTimeId(r.createdAt)}`);
    }
    lines.push(`Flag gagal-setelah-coba-ulang: ${failedAfterRetry ? `AKTIF sejak ${fmtDateTimeId(failedAfterRetry.at)} (run ${failedAfterRetry.runId}) — badge merah` : "tidak aktif"}`);
    lines.push(`Gerbang terakhir tersimpan: ${lastGate ? `${gateStatusLabel} pada ${fmtDateTimeId(lastGate.at)}${lastGate.blokirGagal.length ? ` · blokir: ${lastGate.blokirGagal.join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}${lastGate.acceptedDrop ? " · penurunan SUDAH diterima" : ""}` : "belum ada"}`);
    if (g01Missing) {
      lines.push(`Record hilang (G01) belum diterima: tanggal ${g01Missing.dates.join(", ") || "—"} · aktivitas ${g01Missing.activityIds.join(", ") || "—"}`);
    }
    lines.push("Status run dari Space:");
    if (!runs.length) lines.push("  (belum ada run tercatat)");
    for (const r of runs.slice(0, 10)) {
      const rd = runDurationMs(r);
      lines.push(`  - [${r.status.toUpperCase()}] ${r.label} · mulai ${fmtDateTimeId(r.startedAt)}${r.finishedAt ? ` · selesai ${fmtDateTimeId(r.finishedAt)}` : ""} · durasi ${rd != null ? fmtDurationMs(rd) : "—"}${rd != null && rd > durWarnMs ? ` · WARN durasi > ${settings.durationWarnMinutes} menit` : ""}${r.trigger ? ` · pemicu ${r.trigger}` : ""}${r.retryOf ? ` · coba ulang dari ${r.retryOf}` : ""}${r.retriedBy ? ` · diulang otomatis (${r.retriedBy})` : ""}${r.sweepFailed ? " · digagalkan sweep" : ""}${r.message ? ` · ${r.message}` : ""}`);
    }
    lines.push(`Log sinkron (history.db, ${syncLog.length} entri terakhir):`);
    if (!syncLog.length) lines.push("  (belum ada log sinkron)");
    for (const e of syncLog) {
      lines.push(`  - #${e.id} ${e.status}${e.gate ? `/${e.gate}` : ""} · ${triggerLabel(e.trigger_source)} · ${e.started_at ? fmtDateTimeId(e.started_at) : "—"} · durasi ${fmtDurationMs(e.duration_ms)}${e.duration_ms != null && e.duration_ms > durWarnMs ? ` · WARN durasi > ${settings.durationWarnMinutes} menit` : ""} · baru ${e.new_records ?? "—"} / berubah ${e.changed_records ?? "—"} / sama ${e.same_records ?? "—"} · ${(e.endpoints ?? []).length} endpoint${e.error ? ` · ERROR: ${e.error}` : ""}`);
    }
    lines.push("");
    lines.push("== PENYIMPANAN SNAPSHOT (Step 0.4b — jalur referensi terverifikasi hash) ==");
    if (!saveRecords.length) lines.push("  (belum ada catatan simpan sejak jalur baru aktif)");
    for (const s of saveRecords) {
      lines.push(`  - ${fmtDateTimeId(s.at)} · sync ${s.syncId ?? "—"} · ${(s.payloadBytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB (${s.payloadBytes} byte) · durasi simpan ${fmtDurationMs(s.saveDurationMs)} · ${s.rejected ? `DITOLAK — ${s.reason ?? ""} (snapshot lama tetap)` : s.verified ? "Terverifikasi (hash diterima = hash pipeline)" : "Tersimpan"}${s.prunedRows ? ` · baris basi terpangkas: harian ${s.prunedRows.daily_health} · aktivitas ${s.prunedRows.activities} · detail ${s.prunedRows.activity_details}` : ""}${s.expectedSha256 ? ` · hash pipeline ${s.expectedSha256.slice(0, 12)}…` : ""}${s.receivedSha256 ? ` · hash diterima ${s.receivedSha256.slice(0, 12)}…` : ""}`);
    }
    lines.push("");
    const section = (title: string, ranAt: string | null, results: DiagTest[]) => {
      lines.push(`== ${title} ==`);
      lines.push(`Terakhir dijalankan: ${ranAt ? fmtDateTimeId(ranAt) : "belum pernah"}`);
      if (!results.length) lines.push("(belum ada hasil)");
      for (const r of results) {
        lines.push(`[${r.id}] ${r.status} — ${r.name} (${r.category}, ${r.durationMs} ms)`);
        lines.push(`  Diharapkan: ${r.expected}`);
        lines.push(`  Aktual: ${r.actual}`);
        for (const c of r.checks ?? []) {
          const tag = c.level === "skip" ? "SKIP" : c.level === "warn" ? "WARN" : c.ok ? "OK" : "GAGAL";
          lines.push(`  - ${tag} ${c.label}: diharapkan ${c.expected} · aktual ${c.actual}`);
        }
      }
      lines.push("");
    };
    section("TES SPACE (konsistensi Space vs history.db)", spaceRun?.ranAt ?? null, (spaceRun?.results ?? []).filter((r) => r.id !== "X01"));
    section("TES PIPELINE (history.db vs Fakta Acuan, tests_pipeline.py)", pipeline?.ranAt ?? null, pipeline?.results ?? []);
    if (blockedRunTests) {
      const brPass = blockedRunTests.results.filter((r) => r.status === "PASS").length;
      const brNonPass = blockedRunTests.results.filter((r) => r.status !== "PASS").map((r) => r.id);
      lines.push(`Run diblokir terakhir: sync #${blockedRunTests.syncId} (${fmtDateTimeId(blockedRunTests.at)}) — ${brPass}/${blockedRunTests.results.length} tes lulus pada run itu; yang gagal: ${brNonPass.length ? brNonPass.join(", ") : "-"}.`);
      lines.push("");
    }
    if (x01) {
      lines.push("== UJI RUNNER ==");
      lines.push(`[X01] ${x01.status} — ${x01.name} (${x01.category}, ${x01.durationMs} ms)`);
      lines.push(`  Diharapkan: ${x01.expected}`);
      lines.push(`  Aktual: ${x01.actual}`);
      lines.push("");
    }
    lines.push("== ERROR KLIEN (peramban) ==");
    if (!clientErrors.length) lines.push("Tidak ada error klien tercatat.");
    for (const e of clientErrors) {
      lines.push(`- ${fmtDateTimeId(e.at)} [${e.source}] ${e.message}`);
    }
    return lines.join("\n");
  };

  const copyResults = async () => {
    const text = buildReport();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
      } catch {
        setCopied(false);
      }
      document.body.removeChild(ta);
    }
    setTimeout(() => setCopied(false), 2500);
  };

  // Banner gerbang terakhir — SELALU baris pertama Diagnostik (hotfix
  // insiden S01, diperluas Step 0.5b): status TIGA nilai dari lastGate
  // tersimpan; bila blocked ada, since/testId/reason/consecutive ikut
  // tampil di baris yang sama. Warna: BLOKIR merah, LULUS DENGAN
  // PERINGATAN amber, LULUS hijau.
  // Paket status sinkron 2026-12-02: baris gerbang Diagnostik membaca
  // catatan gerbang tersimpan yang SAMA dengan header (syncGate) lewat
  // syncGateStatusView — nomor sinkron & jam tampil identik. lastGate
  // hanya menyumbang rincian blokir persisten bila ada.
  const gateViewDiag = syncGateStatusView(syncGate);
  // U-B4/U-B5 (perluasan AG46): bila status langsung pipeline aktif
  // (berjalan/selesai), banner gerbang memakai diagText dari
  // view-model yang sama dengan header — termasuk keadaan berjalan
  // dan hasil akhir yang belum termuat; selain itu perilaku lama
  // dari catatan gerbang tersimpan berlaku persis.
  const gateBlocked = liveGateAktif ? liveViewDiag.gagal : gateViewDiag.ada ? gateViewDiag.gagal : gateStatusLabel === "BLOKIR";
  const gateWarn = liveGateAktif ? liveViewDiag.peringatan : gateViewDiag.ada ? gateViewDiag.statusKata === "LULUS DENGAN PERINGATAN" : gateStatusLabel === "LULUS DENGAN PERINGATAN";
  const gateBannerText = liveGateAktif
    ? `${liveViewDiag.diagText}${blockedLine ? ` · ${blockedLine}` : ""}`
    : gateViewDiag.ada
      ? `${gateViewDiag.diagText}${(syncGate?.blokirGagal ?? []).length ? ` — ${(syncGate?.blokirGagal ?? []).join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}`
      : lastGate == null
        ? null
        : `Gerbang terakhir: ${gateStatusLabel}${lastGate.syncId ? ` — sync #${lastGate.syncId}` : ""}, ${fmtDateTimeId(lastGate.at)}${lastGate.blokirGagal.length ? ` — ${lastGate.blokirGagal.join("; ")}` : ""}${blockedLine ? ` · ${blockedLine}` : ""}`;

  return { queryClient, diag, syncLiveDiag, notice, setNotice, copied, setCopied, resyncDays, setResyncDays, keyDate, setKeyDate, greenH, setGreenH, yellowH, setYellowH, durWarn, setDurWarn, confirmAccept, setConfirmAccept, undoConfirmDate, setUndoConfirmDate, rollbackConfirm, setRollbackConfirm, pollRef, anyRunActive, stopPoll, runAll, selfTest, runLiveProbe, liveProbe, liveProbeGagal, rerunPipeline, resync, saveKeyDate, saveSettings, acceptDrop, answerConfirmation, undoConfirmation, applyCalibration, rejectCalibration, rollbackCalibration, pipeline, spaceRun, clientErrors, runs, keyInfo, syncGate, berjalanDiag, liveViewDiag, liveGateAktif, syncLog, saveRecords, completenessSummary, settings, storedConfig, settingsRequest, lifeEventRequests, pendingJurnal, healthRecordRequests, pendingMedis, failedAfterRetry, lastGate, snapshotAsOf, konteksChatDiag, penghubungRingkasan, analisisKeadaanVM, chatContextAsOf, konteksAsOfCocok, waktuJawab, snapshotSchemaVersion, gateStatusLabel, blockedLine, blockedRunTests, g01Missing, durWarnMs, runDurationMs, keyWarn, latestBlocked, clientErrors24h, x01, allResults, counts, lastRunAt, gateViewDiag, gateBlocked, gateWarn, gateBannerText, buildReport, copyResults };
}
