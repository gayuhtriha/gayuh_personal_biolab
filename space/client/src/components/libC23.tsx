// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 23 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ChevronDown, Pencil, Trash2 } from "lucide-react";
import { api } from "../api";
import type { ApiRequest } from "../api";
import { FIELDS } from "../viewModels/libC01";
import { JAM_HHMM_RE_CLIENT, loggerMemoriView } from "./libC10";
import type { LifeEventRequest, LifeEvents, LoggerMemoriEntriVM } from "./libC10";

// ---------- SI-72 (D167-G): Card Memori Logger (tab chat AI) ----------
// Ingatan singkat konteks yang SUDAH tercatat & terverifikasi dari
// field TERSTRUKTUR blok lifeEvents — teks asli (catatan) TIDAK
// ditampilkan di kartu ini. Ubah & Hapus per baris membuat permintaan
// koreksi lewat markLifeEventRequest (jalur yang sama dengan chat);
// permintaan yang belum dieksekusi agen tampil berstatus jujur
// "menunggu dieksekusi".
export function LoggerMemoriCard({ lifeEvents, requests, snapshotAsOf }: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null }) {
  const queryClient = useQueryClient();
  const vm = loggerMemoriView(lifeEvents, requests, snapshotAsOf, Date.now());
  const [editId, setEditId] = useState<number | string | null>(null);
  const [hapusId, setHapusId] = useState<number | string | null>(null);
  const [drafLabel, setDrafLabel] = useState("");
  const [drafTanggal, setDrafTanggal] = useState("");
  const [drafJamMulai, setDrafJamMulai] = useState("");
  const [drafJamSelesai, setDrafJamSelesai] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      setNotice(payload.kind === "hapus"
        ? "Permintaan hapus dicatat — akan diterapkan agen pada sinkron berikutnya."
        : "Koreksi dicatat untuk catatan yang sama — akan diterapkan agen pada sinkron berikutnya.");
      setFormError(null);
      setEditId(null);
      setHapusId(null);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });

  const bukaUbah = (e: LoggerMemoriEntriVM) => {
    const asli = (lifeEvents?.events ?? []).find((x) => String(x.id) === String(e.id));
    setEditId(e.id);
    setHapusId(null);
    setFormError(null);
    setDrafLabel(asli?.label ?? e.label);
    setDrafTanggal(asli?.tanggal ?? e.tanggal);
    setDrafJamMulai(asli?.jamMulai ?? "");
    setDrafJamSelesai(asli?.jamSelesai ?? "");
  };
  const simpanUbah = (e: LoggerMemoriEntriVM) => {
    setFormError(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(drafTanggal)) {
      setFormError("Tanggal tidak valid.");
      return;
    }
    if ((drafJamMulai && !JAM_HHMM_RE_CLIENT.test(drafJamMulai)) || (drafJamSelesai && !JAM_HHMM_RE_CLIENT.test(drafJamSelesai))) {
      setFormError("Jam harus berformat HH:MM (mis. 05:30).");
      return;
    }
    fileRequest.mutate({
      kind: "edit",
      targetId: e.id,
      ...(drafLabel.trim() ? { label: drafLabel.trim() } : {}),
      tanggal: drafTanggal,
      ...(drafJamMulai ? { jamMulai: drafJamMulai } : {}),
      ...(drafJamSelesai ? { jamSelesai: drafJamSelesai } : {}),
    });
  };
  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";

  return (
    <section aria-label="Memori pencatat konteks" className="mb-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
        <BookOpen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden /> Catatan konteks yang sudah tercatat
      </h3>
      {notice ? <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}
      {formError ? <p className="mt-2 text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}
      {vm.kosong ? (
        <div className="mt-2">
          <p className="text-sm font-medium text-[var(--text)]">{vm.pesanKosong}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{vm.caraMulai}</p>
        </div>
      ) : (
        <ul className="mt-2.5 space-y-1.5">
          {vm.entri.map((e) => (
            <li key={String(e.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--text)]">
                <strong>{e.label}</strong>
                <span className="text-[var(--dim)]">{e.tanggalTeks}</span>
                {e.jamTeks ? <span className="text-[var(--dim)]">{e.jamTeks}{e.durasiTeks ? ` · ${e.durasiTeks}` : ""}</span> : null}
                {e.nilaiAngka != null ? <span className="text-[var(--dim)]">nilai {e.nilaiAngka}</span> : null}
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-micro font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]">{e.statusTeks}</span>
              </p>
              {e.penandaJendela ? (
                <p className="mt-0.5 text-xs font-medium text-[var(--amber)]">{e.penandaJendela}</p>
              ) : null}
              {editId === e.id ? (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="text-xs font-medium text-[var(--text)]">
                    Label
                    <input {...FIELDS.markLifeEventRequest.label} type="text" aria-label={`Label baru untuk catatan ${e.label}`} value={drafLabel} onChange={(ev) => setDrafLabel(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Tanggal
                    <input type="date" aria-label={`Tanggal baru untuk catatan ${e.label}`} value={drafTanggal} onChange={(ev) => setDrafTanggal(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Jam mulai
                    <input {...FIELDS.markLifeEventRequest.jamMulai} type="text" inputMode="numeric" placeholder="HH:MM" aria-label={`Jam mulai baru untuk catatan ${e.label}`} value={drafJamMulai} onChange={(ev) => setDrafJamMulai(ev.target.value)} className={inputCls} />
                  </label>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Jam selesai
                    <input {...FIELDS.markLifeEventRequest.jamSelesai} type="text" inputMode="numeric" placeholder="HH:MM" aria-label={`Jam selesai baru untuk catatan ${e.label}`} value={drafJamSelesai} onChange={(ev) => setDrafJamSelesai(ev.target.value)} className={inputCls} />
                  </label>
                  <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                    <button
                      type="button"
                      aria-label={`Simpan koreksi catatan ${e.label}`}
                      disabled={fileRequest.isPending}
                      onClick={() => simpanUbah(e)}
                      className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
                    >
                      {fileRequest.isPending ? "Mencatat…" : "Simpan koreksi"}
                    </button>
                    <button
                      type="button"
                      aria-label="Batalkan pengubahan catatan"
                      disabled={fileRequest.isPending}
                      onClick={() => setEditId(null)}
                      className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-label={`Ubah catatan ${e.label} tanggal ${e.tanggalTeks}`}
                    onClick={() => bukaUbah(e)}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
                  >
                    <Pencil size={12} strokeWidth={1.5} aria-hidden /> Ubah
                  </button>
                  {hapusId === e.id ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Ya, minta hapus catatan ${e.label} tanggal ${e.tanggalTeks}`}
                        disabled={fileRequest.isPending}
                        onClick={() => fileRequest.mutate({ kind: "hapus", targetId: e.id })}
                        className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Ya, minta hapus
                      </button>
                      <button
                        type="button"
                        aria-label="Batalkan permintaan hapus catatan"
                        disabled={fileRequest.isPending}
                        onClick={() => setHapusId(null)}
                        className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Minta hapus catatan ${e.label} tanggal ${e.tanggalTeks}`}
                      onClick={() => { setHapusId(e.id); setEditId(null); }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                    >
                      <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Hapus
                    </button>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {vm.menunggu.length > 0 ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5" aria-label="Permintaan logger yang menunggu dieksekusi">
          <p className="text-xs font-semibold text-[var(--text)]">Baru kamu catat</p>
          <ul className="mt-1.5 space-y-1.5">
            {vm.menunggu.map((m) => (
              <li key={m.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                {m.teks}
                <span className="block text-xs font-medium text-[var(--amber)]">{m.statusTeks}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

// Utang UX 390px (WP-5, D174-G): Card Memori Logger kini hidup di laci
// lipat DI BAWAH area ketik chat (bukan lagi menumpuk di atas panel).
// Label status laci memakai kosakata yang sama dengan isi kartu
// (tercatat / menunggu dieksekusi) agar tidak bertentangan: hitungan
// catatan tercatat + jumlah permintaan yang menunggu dieksekusi.
export function LoggerMemoriDrawer({ lifeEvents, requests, snapshotAsOf }: { lifeEvents: LifeEvents; requests: LifeEventRequest[]; snapshotAsOf: string | null }) {
  const [terbuka, setTerbuka] = useState(false);
  const vm = loggerMemoriView(lifeEvents, requests, snapshotAsOf, Date.now());
  const labelStatus = vm.kosong
    ? "Belum ada catatan konteks"
    : `${vm.entri.length} catatan tercatat${vm.menunggu.length ? ` · ${vm.menunggu.length} menunggu dieksekusi` : ""}`;
  return (
    <div className="border-t border-[var(--border)] px-3 py-2">
      <button
        type="button"
        aria-expanded={terbuka}
        aria-label={`${terbuka ? "Tutup" : "Buka"} laci catatan konteks yang sudah tercatat — ${labelStatus}`}
        onClick={() => setTerbuka((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--text)]">
          <BookOpen size={16} strokeWidth={1.5} className="shrink-0 text-[var(--accent)]" aria-hidden />
          Catatan konteks yang sudah tercatat
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-[var(--dim)]">
          {labelStatus}
          <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${terbuka ? "rotate-180" : ""}`} aria-hidden />
        </span>
      </button>
      {terbuka ? (
        <LoggerMemoriCard lifeEvents={lifeEvents} requests={requests} snapshotAsOf={snapshotAsOf} />
      ) : null}
    </div>
  );
}
