// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 26 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, ChevronDown, Download, X } from "lucide-react";
import { api } from "../api";
import { GRAPH_DATA } from "../graphData";
import type { Dash, DiagData, DiagTest } from "../viewModels/libC01";
import { DIAG_ACCORDIONS, muatHasilTombolView, syncGateStatusView, syncStatusRowModel, syncTriggerLabel } from "../viewModels/libC09";
import type { SyncHeaderVM, SyncStatusRowVM } from "../viewModels/libC09";
import { fmtDateShort } from "./libC12";
import type { Freshness, SyncRunLite } from "../tabs/libC25";

// Step v1.0: baris status sync ringkas — SATU baris interaktif
// (role="button", aria-expanded) menggantikan dua blok status lama
// (badge kesegaran + paragraf status run). Terlipat secara default
// (syncStatusRowModel); panel rincian memuat status run terakhir,
// jenis aksi sync.py, waktu mulai, dan ringkasan snapshot tersimpan.
export function SyncStatusRow({ freshness, latestRun, meta, gate, vm }: { freshness: Freshness; latestRun: SyncRunLite; meta: Dash["meta"]; gate: Dash["syncGate"]; vm: SyncHeaderVM }) {
  const [open, setOpen] = useState(false);
  // Tombol "Muat hasil" (keputusan user 2026-12-03 13.30 WIB): jalur
  // manual memuat hasil sinkron yang sudah terbit tetapi tertahan —
  // action muatHasilSinkron membuat run muat-hasil (agen hanya memanggil
  // saveSnapshotByRef, tanpa sinkron ulang). Sesudah dimulai, query
  // disegarkan agar baris status beralih ke keadaan berjalan dan polling
  // run aktif yang sudah ada mengambil alih sampai hasil termuat.
  const queryClient = useQueryClient();
  const [muatPesan, setMuatPesan] = useState<string | null>(null);
  const [muatGagal, setMuatGagal] = useState<string | null>(null);
  const muatHasil = useMutation({
    mutationFn: async () => await api.muatHasilSinkron({}),
    onSuccess: (res) => {
      setMuatGagal(null);
      setMuatPesan(res.message);
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
    },
    onError: () => {
      setMuatPesan(null);
      setMuatGagal("Muat hasil gagal dimulai. Coba lagi sebentar lagi — data yang tampil tidak berubah.");
    },
  });
  const tombolMuat = muatHasilTombolView(vm);
  // U-B4/U-B5 (D124-G) + perbaikan hantu status 2026-12-03: baris
  // status memakai view-model (vm) yang DIHITUNG SEKALI di App dari
  // satu potret data yang sama dengan tombol Perbarui — spanduk,
  // panel rincian di bawah, dan tombol tidak bisa lagi berselisih.
  // vm sendiri dibangun dari turunan berjalan tunggal
  // (syncRunBerjalanView atas data Diagnostik): jam mulai hanya dari
  // run yang sungguh berjalan, tidak lagi mencampur penanda berjalan
  // kesegaran dashboard dengan jam mulai run terbaru tanpa syarat.
  // Hanya keadaan kosong total (tanpa status langsung & tanpa
  // gerbang tersimpan) yang jatuh ke model lama berbasis waktu snapshot.
  const legacy = syncStatusRowModel({ level: freshness.level, lastSyncAt: freshness.lastSyncAt, anyRunBerjalan: vm.keadaan === "berjalan", gate });
  const model: SyncStatusRowVM = vm.keadaan === "kosong"
    ? legacy
    : { dot: vm.dot, dotClass: vm.dotClass, text: vm.headerText, collapsedByDefault: true };
  const gateView = syncGateStatusView(gate);
  return (
    <div className="mt-2">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`${model.text}. ${open ? "Sembunyikan" : "Tampilkan"} rincian sinkronisasi`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${model.dotClass} ${vm.berdenyut ? "animate-pulse" : ""}`} aria-hidden />
        <span className="text-xs font-semibold text-[var(--text)] tabular-nums">{model.text}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </div>
      {open ? (
        <div className="mt-2 max-w-xl rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs ring-1 ring-[var(--border)]">
          <dl className="space-y-1.5">
            {gateView.ada ? (
              <>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Sinkron terakhir</dt>
                  {/* Jam selesai: dari catatan gerbang tersimpan; bila
                      catatan lama belum membawa jam selesai gerbang
                      (ranAt belum disimpan untuk sinkron itu), jam
                      selesai status pipeline dipakai HANYA bila nomor
                      sinkronnya sama persis — bukan tebakan. */}
                  <dd className="text-[var(--text)] tabular-nums">#{gateView.syncId ?? "—"} · selesai {gateView.waktuTeks ?? (gateView.syncId != null && vm.syncIdLive === gateView.syncId ? vm.selesaiTeks : null) ?? "—"}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pemicu</dt>
                  <dd className="text-[var(--text)]">{gateView.pemicuTeks}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Hasil gerbang</dt>
                  <dd className="text-[var(--text)]">{gateView.statusKata}</dd>
                </div>
              </>
            ) : null}
            {vm.keadaan === "berjalan" ? (
              <>
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Sinkron berjalan</dt>
                  <dd className="text-[var(--text)]">{vm.mulaiTeks ? `Mulai ${vm.mulaiTeks}` : "Sedang berjalan"}{vm.berjalanTeks ? ` · ${vm.berjalanTeks}` : ""} — data yang tampil masih hasil sinkron sebelumnya</dd>
                </div>
                {vm.pemicuTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pemicu berjalan</dt>
                    <dd className="text-[var(--text)]">{vm.pemicuTeks}</dd>
                  </div>
                ) : null}
                {vm.belumTermuat ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status muatan</dt>
                    <dd className="text-[var(--text)]">Sinkron #{vm.syncIdLive ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi — data yang tampil masih snapshot sinkron #{gateView.syncId ?? "—"}; run yang berjalan sedang memuatnya.</dd>
                  </div>
                ) : null}
              </>
            ) : null}
            {vm.keadaan === "selesai" ? (
              <>
                {vm.countsTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Hasil sinkron</dt>
                    <dd className="text-[var(--text)] tabular-nums">{vm.countsTeks}</dd>
                  </div>
                ) : null}
                {vm.durasiTeks ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Durasi sinkron</dt>
                    <dd className="text-[var(--text)] tabular-nums">{vm.durasiTeks}</dd>
                  </div>
                ) : null}
                {vm.alasan ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Alasan gagal</dt>
                    <dd className="text-[var(--rose)]">{vm.alasan}</dd>
                  </div>
                ) : null}
                {vm.belumTermuat ? (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status muatan</dt>
                    <dd className="text-[var(--text)]">Sinkron #{vm.syncIdLive ?? "—"} sudah selesai di pipeline tetapi belum termuat di aplikasi — data yang tampil masih snapshot sinkron #{gateView.syncId ?? "—"}.</dd>
                  </div>
                ) : null}
              </>
            ) : null}
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Status run</dt>
              <dd className="text-[var(--text)]">{latestRun ? `${latestRun.status === "berjalan" ? "Berjalan" : latestRun.status === "selesai" ? "Selesai" : "Gagal"} — ${latestRun.label}` : "Belum ada run tercatat"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Jenis aksi</dt>
              <dd className="text-[var(--text)]">sync.py (GitHub Actions · Cloudflare R2 · Tri-Core Nexus)</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Waktu mulai</dt>
              <dd className="text-[var(--text)] tabular-nums">{latestRun ? fmtDateTimeId(latestRun.startedAt) : "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Snapshot tersimpan</dt>
              <dd className="text-[var(--text)] tabular-nums">{meta ? `Data per ${fmtDateShort(meta.generatedForDate)} · ${fmtDateShort(meta.rangeStart)} – ${fmtDateShort(meta.rangeEnd)}` : "Belum ada snapshot"}</dd>
            </div>
            {freshness.ageHours != null ? (
              <div className="flex gap-2">
                <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Umur data</dt>
                <dd className="text-[var(--text)] tabular-nums">{freshness.ageHours < 1 ? "< 1 jam" : `${Math.floor(freshness.ageHours)} jam`} lalu</dd>
              </div>
            ) : null}
            {latestRun?.message ? (
              <div className="flex gap-2">
                <dt className="w-32 shrink-0 font-semibold text-[var(--dim)]">Pesan run</dt>
                <dd className="text-[var(--text)]">{latestRun.message}</dd>
              </div>
            ) : null}
          </dl>
          {tombolMuat.tampil ? (
            <div className="mt-3 border-t border-[var(--border)] pt-3">
              <button
                type="button"
                aria-label={`Muat hasil sinkron ${tombolMuat.syncId ?? ""} yang sudah terbit ke aplikasi`}
                disabled={muatHasil.isPending}
                onClick={() => muatHasil.mutate()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
              >
                <Download size={16} strokeWidth={1.5} aria-hidden />
                {muatHasil.isPending ? "Meminta muat hasil…" : tombolMuat.label}
              </button>
              <p className="mt-1.5 leading-relaxed text-[var(--dim)]">Memuat snapshot yang sudah terbit ke aplikasi — tanpa menjalankan sinkron ulang dari awal.</p>
              {muatPesan ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-[var(--text)]" role="status">{muatPesan}</p> : null}
              {muatGagal ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-[var(--rose)]" role="alert">{muatGagal}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function fmtDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" }).format(d)} WIB`;
}

export function statusBadgeClass(status: string): string {
  if (status === "PASS") return "bg-[var(--lime)] text-black";
  if (status === "WARN") return "bg-[var(--amber)] text-black";
  if (status === "SKIP") return "bg-[var(--dim)] text-black";
  return "bg-[var(--rose)] text-black";
}

export function checkMark(level: string | undefined, ok: boolean): { kind: "ok" | "warn" | "skip" | "fail"; className: string } {
  const lvl = level ?? (ok ? "ok" : "fail");
  if (lvl === "ok") return { kind: "ok", className: "text-[var(--lime)]" };
  if (lvl === "warn") return { kind: "warn", className: "text-[var(--amber)]" };
  if (lvl === "skip") return { kind: "skip", className: "text-[var(--dim)]" };
  return { kind: "fail", className: "text-[var(--rose)]" };
}

// Step v1.0 (zero-emoji): penanda hasil pemeriksaan sebagai ikon garis
// tipis Lucide (menggantikan glif teks lama).
export function CheckMarkIcon({ level, ok }: { level: string | undefined; ok: boolean }) {
  const mark = checkMark(level, ok);
  return (
    <span aria-hidden="true" className={`mt-0.5 inline-flex shrink-0 ${mark.className}`}>
      {mark.kind === "ok" ? <Check size={13} strokeWidth={1.5} />
        : mark.kind === "warn" ? <AlertTriangle size={13} strokeWidth={1.5} />
        : mark.kind === "skip" ? <span className="px-0.5 text-xs font-semibold leading-none">–</span>
        : <X size={13} strokeWidth={1.5} />}
    </span>
  );
}

export function TestResultCard({ r }: { r: DiagTest }) {
  const [open, setOpen] = useState(false);
  const checks = r.checks ?? [];
  // Kelas tes D9 (Step 0.3): PERINGATAN yang tidak PASS ditandai merah —
  // snapshot tetap terbit; BLOKIR yang gagal menahan snapshot di pipeline.
  const kelasWarn = r.kelas === "peringatan" && r.status !== "PASS";
  return (
    <div className={`rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ${kelasWarn ? "ring-2 ring-[var(--rose)]" : "ring-[var(--border)]"}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(r.status)}`}>{r.status}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug text-[var(--text)]">{r.id} — {r.name}</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">{r.category} · {r.durationMs} ms</p>
          {r.kelas === "peringatan" ? (
            <p className={`mt-1 text-2xs font-semibold ${kelasWarn ? "text-[var(--rose)]" : "text-[var(--dim)]"}`}>
              Kelas PERINGATAN (D9) — selisih dari Fakta Acuan; snapshot tetap terbit dan selisihnya ditandai merah di sini.
            </p>
          ) : null}
          {r.kelas === "blokir" ? (
            <p className="mt-1 text-2xs font-semibold text-[var(--dim)]">
              Kelas BLOKIR (D9) — bila gagal, sync.py keluar dengan exit code ≠ 0 dan snapshot lama tetap dipakai.
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-3 space-y-1.5 text-xs leading-relaxed">
        <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Diharapkan: </span>{r.expected}</p>
        <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Aktual: </span>{r.actual}</p>
      </div>
      {checks.length > 0 ? (
        <div className="mt-2">
          <button
            type="button"
            aria-label={`Lihat rincian pemeriksaan tes ${r.id}`}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="text-xs font-semibold text-[var(--accent)]"
          >
            {open ? "Sembunyikan rincian" : `Rincian pemeriksaan (${checks.length})`}
          </button>
          {open ? (
            <ul className="mt-2 space-y-1.5 border-t border-[var(--border)] pt-2">
              {checks.map((c, i) => {
                return (
                  <li key={`${r.id}-check-${i}`} className="flex items-start gap-2 text-xs leading-relaxed">
                    <CheckMarkIcon level={c.level} ok={c.ok} />
                    <span className="text-[var(--text)]"><span className="font-medium">{c.label}:</span> diharapkan {c.expected} · aktual {c.actual}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export type DiagRun = DiagData["runs"][number];

export function runStatusChip(r: DiagRun) {
  if (r.status === "berjalan") return <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">BERJALAN</span>;
  if (r.status === "selesai") return <span className="rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-xs font-semibold text-black">SELESAI</span>;
  return <span className="rounded-full bg-[var(--rose)] px-2.5 py-0.5 text-xs font-semibold text-black">GAGAL</span>;
}

export function triggerLabel(raw: string | null | undefined): string {
  // Kata awam yang sama dengan status header (syncTriggerLabel, sumber
  // tunggal atribusi) — daftar run & log sinkron Diagnostik menyebut
  // asal run persis seperti header.
  if (raw == null) return "—";
  return syncTriggerLabel(raw);
}

export function fmtDurationMs(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} detik`;
  return `${Math.floor(s / 60)} mnt ${s % 60} dtk`;
}

// Step v1.0: akordeon kategori Diagnostik — TERLIPAT secara default
// (DIAG_ACCORDIONS.openByDefault false; dibuktikan AG25). Semua kartu
// diagnostik lama tetap dapat dijangkau di dalam akordeon ini.
export function DiagAccordion({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const acc = DIAG_ACCORDIONS.find((a) => a.id === id);
  const [open, setOpen] = useState<boolean>(acc?.openByDefault ?? false);
  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Buka"} kategori diagnostik ${title}`}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="font-display text-base font-semibold uppercase tracking-wide text-[var(--text)]">{title}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? <div className="border-t border-[var(--border)] px-4 pb-4">{children}</div> : null}
    </div>
  );
}

// ---------- Graph Engineering (salinan Graph, 2026-12-02) ----------
// Panel Graph di Diagnostik: menggambar graph RESMI pipeline salinan ini
// dari GRAPH_DATA (konversi persis graph/graph.yaml di garmin_base_graph).
// Space hanya MENAMPILKAN graph; graph berubah hanya lewat keputusan user.
export const GRAPH_STAGES: { title: string; note: string; nodeIds: string[] }[] = [
  { title: "Pemicu & Orkestrasi", note: "Cron belum aktif untuk salinan ini — run dimulai manual dari Space. Router bukan mata rantai data.", nodeIds: ["cron-trigger", "sync-orchestrator"] },
  { title: "Tarik & Simpan", note: "Data mentah Garmin masuk raw store, lalu dinormalisasi ke history.db — satu-satunya sumber kebenaran (A1).", nodeIds: ["garmin-fetch", "raw-store", "history-writer"] },
  { title: "Hitung — Fan-Out dari history.db", note: "Tujuh executor independen; semuanya hanya membaca history.db dan tidak saling membaca. Fan-out ini logis/dokumenter: runtime Python tetap serial.", nodeIds: ["calc-completeness", "calc-baselines", "calc-strain-recovery", "calc-ambient-strain", "calc-sports-summary", "calc-health-life", "followup-decider"] },
  { title: "Rakit — Fan-In", note: "Snapshot kandidat hanya dirakit bila semua blok hitung selesai; blok yang gagal tidak dirapikan masuk.", nodeIds: ["snapshot-synthesizer"] },
  { title: "Gerbang Terbit", note: "Dua anchor deterministik menilai kandidat; gate memutuskan TERBIT atau karantina ke blocked/ — snapshot baik terakhir tidak pernah tertimpa kandidat gagal.", nodeIds: ["tool-schema-contract", "tool-pipeline-tests", "deploy-gate"] },
  { title: "Space & Tanya AI", note: "Space hanya membaca snapshot TERBIT. Pertanyaan AI dirutekan deterministik 3 lapis sebelum model dipanggil; query Lapis 3 selalu lewat router, bukan model.", nodeIds: ["space-server", "ai-router-3layer", "tool-query-history", "ai-chat", "tool-ai-guardrails"] },
  { title: "Pengawasan Antar-Run", note: "Human Gate memegang keputusan yang mengikat; Outer Loop mengawasi graph itu sendiri di luar run.", nodeIds: ["human-gate", "outer-loop-supervisor"] },
];

export const GRAPH_ROLE_CLASS: Record<string, string> = {
  ROUTER: "bg-[var(--sky)] text-black",
  EXECUTOR: "bg-[var(--accent)] text-[#0f172a]",
  ANCHOR: "bg-[var(--amber)] text-black",
  VERIFIER: "bg-[var(--rose)] text-black",
  SYNTHESIZER: "bg-[var(--cyan)] text-black",
  HUMAN_GATE: "bg-[var(--lime)] text-black",
  SUPERVISOR: "bg-[var(--dim)] text-black",
  OUTER_LOOP: "bg-[var(--dim)] text-black",
};

export const GRAPH_NODE_BY_ID = new Map(GRAPH_DATA.nodes.map((n) => [n.id, n]));
