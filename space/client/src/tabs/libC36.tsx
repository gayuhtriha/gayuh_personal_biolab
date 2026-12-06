// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 36 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api } from "../api";
import type { ApiRequest } from "../api";
import { FIELDS } from "../viewModels/libC01";
import type { Dash, DashConfig } from "../viewModels/libC01";
import { fmtTanggalLogger, lifeEventPresetsOf, loggerKelasUntukPreset } from "../components/libC10";
import type { LifeEvent, LifeEventPreset, LifeEventRequest, LifeEvents } from "../components/libC10";
import { todayJakartaClient } from "../components/libC11";
import { SECTION_TITLE_CLASS, SectionHeading, fmtDateFull, fmtDateShort } from "../components/libC12";
import { parseIdNumber } from "./libC31";
import { lifeEventPresetIcon } from "../components/libC33";
import type { HealthRecordsData } from "../components/libC34";
import { MedicalRecordsPanel } from "../components/libC35";
import { PanelEksperimenN1 } from "../components/PanelN1";

export function JournalPanel({ lifeEvents, requests, config, healthRecords, healthRequests }: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; config: DashConfig | null; healthRecords: HealthRecordsData; healthRequests: Dash["healthRecordRequests"] }) {
  const queryClient = useQueryClient();
  const presets = lifeEventPresetsOf(config);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState(() => todayJakartaClient());
  const [tipe, setTipe] = useState(() => presets[0]?.id ?? "catatan_bebas");
  const [nilai, setNilai] = useState("");
  const [catatan, setCatatan] = useState("");
  const [kecualikan, setKecualikan] = useState(() => presets[0]?.kecualikanDefault ?? false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);
  // SI-39 (D167-G): label satu-ketuk — preset yang menunggu nilai
  // skala (perasaan_pagi) + struk hasil ketukan terakhir.
  const [quickScaleId, setQuickScaleId] = useState<string | null>(null);
  const [strukCepat, setStrukCepat] = useState<string | null>(null);

  const selectedPreset = presets.find((p) => p.id === tipe) ?? null;
  const berskala = selectedPreset != null && selectedPreset.skalaMin != null && selectedPreset.skalaMaks != null;

  const onTipeChange = (id: string) => {
    setTipe(id);
    const p = presets.find((x) => x.id === id);
    // Kotak centang mengikuti default preset tipe yang baru dipilih
    // (sakit → tercentang); user tetap bisa mengubahnya sebelum kirim.
    setKecualikan(p?.kecualikanDefault ?? false);
    setNilai("");
  };

  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: () => {
      setNotice("Permintaan dicatat — akan diterapkan agen pada sinkron berikutnya. Jurnal terbit di sini setelah snapshot baru tersimpan.");
      setFormError(null);
      setCatatan("");
      setNilai("");
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });

  const submit = () => {
    setFormError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      setFormError("Tanggal jurnal tidak valid.");
      return;
    }
    let nilaiAngka: number | undefined;
    if (berskala && selectedPreset) {
      const n = parseIdNumber(nilai);
      if (n == null || n < (selectedPreset.skalaMin ?? 1) || n > (selectedPreset.skalaMaks ?? 5)) {
        setFormError(`Nilai ${selectedPreset.label} wajib diisi antara ${selectedPreset.skalaMin} dan ${selectedPreset.skalaMaks}.`);
        return;
      }
      nilaiAngka = n;
    }
    fileRequest.mutate({
      kind: "tambah",
      tanggal,
      tipe,
      ...(nilaiAngka != null ? { nilaiAngka } : {}),
      ...(catatan.trim() ? { catatan: catatan.trim() } : {}),
      kecualikanBaseline: kecualikan,
    });
  };

  // SI-39: ketukan adalah konfirmasi eksplisit user — permintaan
  // tambah dicatat langsung dengan sumber ketuk_satu, status
  // terkonfirmasi, asal ketuk_satu, tanpa dialog tambahan.
  const quickTap = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      const p = presets.find((x) => x.id === payload.tipe);
      setStrukCepat(`Tercatat: ${p?.label ?? payload.tipe} · ${fmtTanggalLogger(payload.tanggal)}${payload.nilaiAngka != null ? ` · nilai ${payload.nilaiAngka}` : ""} — menunggu dieksekusi agen pada sinkron berikutnya.`);
      setFormError(null);
      setQuickScaleId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Label gagal dicatat — coba lagi sebentar lagi."),
  });
  const ketukPreset = (p: LifeEventPreset, nilaiAngka?: number) => {
    if (p.skalaMin != null && p.skalaMaks != null && nilaiAngka == null) {
      setQuickScaleId(p.id);
      return;
    }
    quickTap.mutate({
      kind: "tambah",
      tanggal: todayJakartaClient(),
      tipe: p.id,
      label: p.label,
      ...(loggerKelasUntukPreset(p.id) ? { kelas: loggerKelasUntukPreset(p.id) as string } : {}),
      sumber: "ketuk_satu",
      statusKonfirmasi: "terkonfirmasi",
      asalPemicu: "ketuk_satu",
      confirmed: true,
      ...(nilaiAngka != null ? { nilaiAngka } : {}),
      kecualikanBaseline: p.kecualikanDefault,
    });
  };

  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";

  // Kelompokkan event per tanggal, terbaru di atas.
  const byDate = new Map<string, LifeEvent[]>();
  for (const e of lifeEvents?.events ?? []) {
    const arr = byDate.get(e.tanggal) ?? [];
    arr.push(e);
    byDate.set(e.tanggal, arr);
  }
  const dateGroups = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const pending = requests.filter((r) => r.status === "menunggu");
  const riwayat = requests.filter((r) => r.status !== "menunggu").slice(0, 5);

  const requestLine = (r: LifeEventRequest): string =>
    r.kind === "hapus"
      ? `Hapus catatan #${r.targetId ?? r.eventId ?? "—"}`
      : r.kind === "edit"
        ? `Koreksi catatan #${r.targetId ?? "—"}${r.label ? ` → ${r.label}` : ""}${r.tanggal ? ` · ${r.tanggal}` : ""}`
        : r.kind === "tolak"
          ? `Tolak usulan ${r.label ?? r.tipe ?? "konteks"} · ${r.tanggal ?? "—"} — tidak ada yang tersimpan`
          : `${r.label ?? r.tipe ?? "Catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`;

  return (
    <section aria-label="Jurnal kejadian hidup" className="mx-auto mt-4 w-full max-w-3xl">
      <h2 className={SECTION_TITLE_CLASS}>Jurnal</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Catatan konteks harian yang tidak dimiliki Garmin — sakit, perjalanan, kafein sore, perasaan pagi, dan lainnya. Menyimpan di sini mencatat <strong className="text-[var(--text)]">permintaan</strong>: agen menerapkannya ke data pipeline pada sinkron berikutnya, lalu catatan terbit di bawah dan tanggalnya yang dikecualikan berhenti ikut membentuk baseline pribadi.
      </p>

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Catat cepat — satu ketuk untuk hari ini</h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Ketuk labelnya dan catatan hari ini langsung tercatat sebagai terkonfirmasi — tanpa isian. Untuk tanggal lain atau keterangan tambahan, pakai formulir di bawah.</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Label konteks satu ketuk untuk hari ini">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={`Catat cepat ${p.label} untuk hari ini`}
              disabled={quickTap.isPending}
              onClick={() => ketukPreset(p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              <span aria-hidden className="inline-flex text-[var(--accent)]">{lifeEventPresetIcon(p.id)}</span>
              {p.label}
            </button>
          ))}
        </div>
        {quickScaleId ? (() => {
          const p = presets.find((x) => x.id === quickScaleId);
          if (!p) return null;
          return (
            <div className="mt-2.5">
              <p className="text-xs font-medium text-[var(--text)]">Nilai {p.label.toLowerCase()} pagi ini ({p.skalaMin}–{p.skalaMaks}) — ketuk untuk langsung mencatat:</p>
              <div className="mt-1.5 inline-flex rounded-full bg-[var(--surface2)] p-1 ring-1 ring-[var(--border)]" role="group" aria-label={`Nilai cepat ${p.label} skala ${p.skalaMin} sampai ${p.skalaMaks}`}>
                {Array.from({ length: (p.skalaMaks ?? 5) - (p.skalaMin ?? 1) + 1 }, (_, i) => (p.skalaMin ?? 1) + i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Catat cepat ${p.label} nilai ${n} untuk hari ini`}
                    disabled={quickTap.isPending}
                    onClick={() => ketukPreset(p, n)}
                    className="min-h-[44px] min-w-[40px] rounded-full px-3 text-sm font-semibold tabular-nums text-[var(--dim)] disabled:opacity-50"
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button type="button" aria-label="Batalkan pencatatan cepat berskala" onClick={() => setQuickScaleId(null)} className="ml-2 rounded-full px-2 py-1 text-xs font-semibold text-[var(--dim)]">Batal</button>
            </div>
          );
        })() : null}
        {strukCepat ? <p className="mt-2.5 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium text-[var(--text)]" role="status">{strukCepat}</p> : null}
      </div>

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Tambah catatan</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={labelCls}>
            Tanggal
            <input type="date" aria-label="Tanggal kejadian jurnal" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={inputCls} />
          </label>
          <div className="sm:col-span-2">
            <p className={labelCls} id="jurnal-preset-label">Jenis catatan</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-labelledby="jurnal-preset-label">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={tipe === p.id}
                  aria-label={`Pilih jenis catatan ${p.label}`}
                  onClick={() => onTipeChange(p.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${tipe === p.id ? "bg-[#22c55e] text-[#0f172a] shadow-sm ring-[#22c55e]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)] hover:ring-[var(--accent)]"}`}
                >
                  <span aria-hidden className={`inline-flex ${tipe === p.id ? "text-[#0f172a]" : "text-[var(--accent)]"}`}>{lifeEventPresetIcon(p.id)}</span>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {berskala && selectedPreset ? (
            <div>
              <p className={labelCls}>Nilai {selectedPreset.label.toLowerCase()} ({selectedPreset.skalaMin}–{selectedPreset.skalaMaks})</p>
              <div className="mt-1.5 inline-flex rounded-full bg-[var(--surface2)] p-1 ring-1 ring-[var(--border)]" role="group" aria-label={`Nilai ${selectedPreset.label} skala ${selectedPreset.skalaMin} sampai ${selectedPreset.skalaMaks}`}>
                {Array.from({ length: (selectedPreset.skalaMaks ?? 5) - (selectedPreset.skalaMin ?? 1) + 1 }, (_, i) => (selectedPreset.skalaMin ?? 1) + i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={nilai === String(n)}
                    aria-label={`Nilai ${selectedPreset.label} ${n}`}
                    onClick={() => setNilai(String(n))}
                    className={`min-h-[44px] min-w-[40px] rounded-full px-3 text-sm font-semibold tabular-nums transition ${nilai === String(n) ? "bg-[#22c55e] text-[#0f172a] shadow-sm" : "text-[var(--dim)] hover:text-[var(--text)]"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <label className={labelCls}>
            Catatan (opsional)
            <input
              {...FIELDS.markLifeEventRequest.catatan}
              type="text"
              aria-label="Catatan bebas untuk kejadian ini"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className={inputCls}
              placeholder="mis. flu ringan, badan pegal"
            />
          </label>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={kecualikan}
          aria-label="Kecualikan dari baseline 28h"
          onClick={() => setKecualikan((v) => !v)}
          className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-left"
        >
          <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${kecualikan ? "bg-emerald-500" : "bg-[var(--border)]"}`} aria-hidden>
            <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${kecualikan ? "translate-x-5" : "translate-x-0"}`} />
          </span>
          <span className="text-sm text-[var(--text)]">
            Kecualikan dari baseline 28h
            <span className="block text-xs text-[var(--dim)]">Otomatis aktif untuk Sakit (default mengikuti jenis catatan); tanggal ini berhenti ikut membentuk baseline pribadi.</span>
          </span>
        </button>
        {formError ? <p className="mt-2 text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}
        <div className="mt-3">
          <button
            type="button"
            aria-label="Catat permintaan jurnal baru untuk diterapkan agen"
            disabled={fileRequest.isPending}
            onClick={submit}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {fileRequest.isPending ? "Mencatat…" : "Catat permintaan"}
          </button>
        </div>
      </div>

      {requests.length > 0 ? (
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Permintaan jurnal yang dicatat">
          <h3 className="text-sm font-semibold text-[var(--text)]">Permintaan tercatat</h3>
          {pending.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {pending.map((r) => (
                <li key={r.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                  {requestLine(r)}
                  <span className="block text-xs font-medium text-[var(--amber)]">Permintaan dicatat — akan diterapkan agen</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada permintaan yang menunggu.</p>
          )}
          {riwayat.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-[var(--dim)]">
              {riwayat.map((r) => (
                <li key={r.id}>
                  {requestLine(r)} — <strong className={r.status === "ditolak" ? "text-[var(--rose)]" : "text-[var(--text)]"}>{r.status}</strong>
                  {r.message ? ` · ${r.message}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <h3 className="text-sm font-semibold text-[var(--text)]">Linimasa catatan (30 hari terakhir)</h3>
        {!lifeEvents ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            Blok jurnal belum terbit di snapshot tersimpan — catatan mulai tampil setelah sinkron pertama yang menerbitkan snapshot v4. Permintaan yang kamu catat lewat formulir di atas tetap tersimpan dan akan diterapkan agen.
          </p>
        ) : dateGroups.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">Belum ada catatan jurnal pada 30 hari terakhir.</p>
        ) : (
          <div className="relative mt-3 ml-1.5 space-y-4 border-l border-[var(--border)] pl-4">
            {dateGroups.map(([date, evs]) => (
              <div key={date} className="relative">
                <span className="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]" aria-hidden />
                <p className="text-xs font-semibold text-[var(--dim)]">{fmtDateFull(date)}</p>
                <ul className="mt-1.5 space-y-1.5">
                  {evs.map((e) => (
                    <li key={String(e.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text)]">
                        <strong>{e.label}</strong>
                        {e.nilaiAngka != null ? <span className="text-[var(--dim)]">nilai {e.nilaiAngka}</span> : null}
                        {e.kecualikanBaseline ? (
                          <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-micro font-semibold text-[var(--rose)] ring-1 ring-[var(--rose)]">dikecualikan dari baseline</span>
                        ) : null}
                      </p>
                      {e.catatan ? <p className="mt-0.5 text-sm text-[var(--dim)]">{e.catatan}</p> : null}
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-2xs text-[var(--dim)]">
                        <span>sumber: {e.sumber ?? "—"}</span>
                        {confirmDeleteId === e.id ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Ya, minta hapus catatan ${e.label} tanggal ${fmtDateShort(e.tanggal)}`}
                              disabled={fileRequest.isPending}
                              onClick={() => fileRequest.mutate({ kind: "hapus", eventId: e.id })}
                              className="rounded-full bg-[var(--rose)] px-3 py-1 font-semibold text-white disabled:opacity-50"
                            >
                              Ya, minta hapus
                            </button>
                            <button
                              type="button"
                              aria-label="Batalkan permintaan hapus catatan"
                              disabled={fileRequest.isPending}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Minta hapus catatan ${e.label} tanggal ${fmtDateShort(e.tanggal)}`}
                            onClick={() => setConfirmDeleteId(e.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                          >
                            <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Minta hapus
                          </button>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {lifeEvents && lifeEvents.tanggalDikecualikan.length > 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
            Tanggal dikecualikan dari baseline: {lifeEvents.tanggalDikecualikan.map((d) => fmtDateShort(d)).join(", ")}.
          </p>
        ) : null}
      </div>

      {/* Step 0.10 (B8): panel Catatan Medis di dalam tab Jurnal.
          Penataan UI/UX: blok MCU & Lab dipisah tegas dari catatan
          harian dengan judul bagiannya sendiri; alur tempel →
          pratinjau draf → konfirmasi di dalam panel TIDAK berubah. */}
      <div className="mt-4 border-t border-[var(--border)] pt-5">
        <SectionHeading title="MCU & Lab" sub="Hasil pemeriksaanmu tersimpan di sini, terpisah dari catatan harian di atas. Menambah hasil tetap lewat tempel teks, periksa pratinjau drafnya, lalu konfirmasi." />
      </div>
      <MedicalRecordsPanel healthRecords={healthRecords} requests={healthRequests} />

      {/* WP-9 (D179-G): panel Uji Coba Mandiri N=1 (FP-05) —
          buat uji, catat kepatuhan harian, hentikan uji; semua
          lewat aksi server n1* -> manageN1Trial -> CLI pipeline. */}
      <div className="mt-4 border-t border-[var(--border)] pt-5">
        <SectionHeading title="Uji Coba Mandiri (N=1)" sub="Uji satu perubahan kecil pada dirimu sendiri dengan cara yang rapi: tetapkan perlakuan & durasinya, catat kepatuhan tiap hari, dan biarkan sistem menilai sesudah datanya cukup — bukan dari tebakan." />
      </div>
      <PanelEksperimenN1 />
    </section>
  );
}

// Tipe cangkang App: objek keadaan cangkang diteruskan utuh ke komponen
// tab (WP-5). Tipe longgar disengaja di batas komposisi ini saja —
// setiap nilai di dalamnya tetap bertipe ketat di tempat ia dibuat.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AppShell = any;
