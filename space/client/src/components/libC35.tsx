// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 35 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileCheck2, Stethoscope, Trash2 } from "lucide-react";
import { api } from "../api";
import type { ApiRequest } from "../api";
import { FIELDS } from "../viewModels/libC01";
import type { Dash } from "../viewModels/libC01";
import { HEALTH_RECORD_CONFIRM_LABEL, HEALTH_RECORD_PANEL_TITLE, healthRecordFlagMeta } from "../viewModels/libC08";
import { fmtDateShort } from "./libC12";
import { parseIdNumber } from "../tabs/libC31";
import { emptyMedDraft } from "./libC34";
import type { HealthRecordRequestRow, HealthRecordRow, HealthRecordsData, MedDraftRow } from "./libC34";

export function MedicalRecordsPanel({ healthRecords, requests }: { healthRecords: HealthRecordsData; requests: Dash["healthRecordRequests"] }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [manual, setManual] = useState<MedDraftRow>(() => emptyMedDraft());
  const [pasteText, setPasteText] = useState("");
  const [draft, setDraft] = useState<MedDraftRow[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
  };
  const fileRequest = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markHealthRecordRequest">) => await api.markHealthRecordRequest(payload),
    onSuccess: (_res, payload) => {
      setNotice(payload.type === "hapus"
        ? "Permintaan hapus dicatat — akan diterapkan agen pada sinkron berikutnya."
        : "Permintaan rekam medis dicatat — akan diterapkan agen pada sinkron berikutnya, lalu catatan terbit di sini setelah snapshot baru tersimpan.");
      setFormError(null);
      setDraft([]);
      setConfirmDeleteId(null);
      invalidate();
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan gagal dicatat — coba lagi sebentar lagi."),
  });
  const draftFromText = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "draftLabRecords">) => await api.draftLabRecords(payload),
    onSuccess: (res) => {
      if (res.records.length === 0) {
        setFormError("Tidak ada baris parameter yang terbaca dari teks itu. Coba format 'Parameter: nilai satuan (rujukan min - maks)' per baris.");
        return;
      }
      setFormError(null);
      setDraft(res.records.map((r) => ({
        tanggal: r.tanggal,
        kategori: r.kategori ?? "Hasil Lab",
        parameter: r.parameter,
        nilaiAngka: r.nilaiAngka != null ? String(r.nilaiAngka) : "",
        nilaiTeks: r.nilaiTeks ?? "",
        satuan: r.satuan ?? "",
        rujukanMin: r.rujukanMin != null ? String(r.rujukanMin) : "",
        rujukanMaks: r.rujukanMaks != null ? String(r.rujukanMaks) : "",
        catatan: r.catatan ?? "",
      })));
      setNotice(`Draf ${res.records.length} baris terbaca dari teks — periksa & sunting di kartu pratinjau, lalu tekan "${HEALTH_RECORD_CONFIRM_LABEL}". Draf belum tersimpan.`);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Draf gagal dibuat — coba lagi sebentar lagi."),
  });

  const setDraftCell = (idx: number, key: keyof MedDraftRow, value: string) => {
    setDraft((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));
  };
  const addManualToDraft = () => {
    setFormError(null);
    if (!manual.parameter.trim()) {
      setFormError("Parameter wajib diisi pada formulir manual.");
      return;
    }
    if (!manual.nilaiAngka.trim() && !manual.nilaiTeks.trim()) {
      setFormError("Isi nilai angka atau nilai teks pada formulir manual.");
      return;
    }
    setDraft((prev) => [...prev, { ...manual, parameter: manual.parameter.trim() }]);
    setManual((m) => ({ ...emptyMedDraft(), tanggal: m.tanggal, kategori: m.kategori }));
    setNotice("Baris ditambahkan ke draf — periksa di kartu pratinjau di bawah, lalu konfirmasi untuk menyimpan.");
  };
  const confirmDraft = () => {
    setFormError(null);
    const records: ApiRequest<typeof api, "markHealthRecordRequest">["records"] = [];
    for (const [i, r] of draft.entries()) {
      const nilaiAngka = r.nilaiAngka.trim() ? parseIdNumber(r.nilaiAngka) : null;
      if (!r.parameter.trim()) {
        setFormError(`Baris draf ${i + 1}: parameter wajib diisi.`);
        return;
      }
      if (r.nilaiAngka.trim() && nilaiAngka == null) {
        setFormError(`Baris draf ${i + 1} (${r.parameter.trim()}): nilai angka tidak terbaca — gunakan format Indonesia, mis. 5,7.`);
        return;
      }
      if (nilaiAngka == null && !r.nilaiTeks.trim()) {
        setFormError(`Baris draf ${i + 1} (${r.parameter.trim()}): isi nilai angka atau nilai teks.`);
        return;
      }
      const rujukanMin = r.rujukanMin.trim() ? parseIdNumber(r.rujukanMin) : null;
      const rujukanMaks = r.rujukanMaks.trim() ? parseIdNumber(r.rujukanMaks) : null;
      records.push({
        tanggal: r.tanggal,
        kategori: r.kategori.trim() || "Hasil Lab",
        parameter: r.parameter.trim(),
        ...(nilaiAngka != null ? { nilaiAngka } : {}),
        ...(r.nilaiTeks.trim() ? { nilaiTeks: r.nilaiTeks.trim() } : {}),
        ...(r.satuan.trim() ? { satuan: r.satuan.trim() } : {}),
        ...(rujukanMin != null ? { rujukanMin } : {}),
        ...(rujukanMaks != null ? { rujukanMaks } : {}),
        ...(r.catatan.trim() ? { catatan: r.catatan.trim() } : {}),
      });
    }
    if (records.length === 0) {
      setFormError("Draf kosong — tambahkan baris lewat formulir manual atau tempel teks lab dulu.");
      return;
    }
    fileRequest.mutate({ type: "tambah", confirmed: true, records });
  };

  const inputCls = "mt-1 block w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";
  const records = healthRecords?.records ?? [];
  const ringkasan = healthRecords?.ringkasanLuarRujukan ?? [];
  const pending = requests.filter((r) => r.status === "menunggu");
  const riwayat = requests.filter((r) => r.status !== "menunggu").slice(0, 5);
  const requestLine = (r: HealthRecordRequestRow): string =>
    r.type === "hapus"
      ? `Hapus rekaman #${r.recordId ?? "—"}`
      : `Tambah ${r.records.length} baris: ${r.records.map((x) => x.parameter).join(", ")}`;

  return (
    <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Panel catatan medis">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
        <Stethoscope size={16} strokeWidth={1.5} className="text-[var(--accent)]" aria-hidden />
        {HEALTH_RECORD_PANEL_TITLE}
        <FileCheck2 size={16} strokeWidth={1.5} className="text-[var(--dim)]" aria-hidden />
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Hasil MCU &amp; laboratorium tersimpan dari snapshot. Menambah atau menghapus di sini mencatat <strong className="text-[var(--text)]">permintaan terkonfirmasi</strong>: agen menerapkannya ke data pipeline pada sinkron berikutnya. Tidak ada yang tersimpan tanpa pratinjau &amp; konfirmasi eksplisit.
      </p>

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}
      {formError ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}

      {ringkasan.length > 0 ? (
        <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--amber)]">
          <p className="text-xs font-semibold text-[var(--text)]">Di luar rentang rujukan</p>
          <ul className="mt-1 space-y-0.5 text-xs text-[var(--dim)]">
            {ringkasan.map((r, i) => (
              <li key={i}>
                {r.parameter} · {fmtDateShort(r.tanggal)} · <strong className="text-[var(--text)]">{r.nilaiAngka != null ? r.nilaiAngka.toLocaleString("id-ID") : "—"}{r.satuan ? ` ${r.satuan}` : ""}</strong> · {healthRecordFlagMeta(r.flag).label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Rekam medis tersimpan</h4>
      {!healthRecords ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          Blok rekam medis belum terbit di snapshot tersimpan — catatan mulai tampil setelah sinkron pertama yang menerbitkan snapshot v7. Permintaan terkonfirmasi yang kamu catat lewat formulir di bawah tetap tersimpan dan akan diterapkan agen.
        </p>
      ) : records.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--dim)]">Belum ada rekam medis tersimpan. Tambahkan hasil MCU/lab lewat formulir manual atau tempel teks hasil lab di bawah.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {records.map((r: HealthRecordRow) => {
            const meta = healthRecordFlagMeta(r.flag);
            return (
              <li key={String(r.id)} className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text)]">
                  <strong>{r.parameter}</strong>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold ${meta.chipClass}`}>
                    {r.nilaiAngka != null ? r.nilaiAngka.toLocaleString("id-ID") : (r.nilaiTeks ?? "—")}{r.satuan ? ` ${r.satuan}` : ""} · {meta.label}
                  </span>
                  <span className="text-xs text-[var(--dim)]">{fmtDateShort(r.tanggal)} · {r.kategori}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-[var(--dim)]">
                  <span>
                    Rujukan: {r.rujukanMin != null || r.rujukanMaks != null
                      ? `${r.rujukanMin != null ? r.rujukanMin.toLocaleString("id-ID") : "—"} – ${r.rujukanMaks != null ? r.rujukanMaks.toLocaleString("id-ID") : "—"}${r.satuan ? ` ${r.satuan}` : ""}`
                      : "—"}
                  </span>
                  <span>· sumber: {r.sumber ?? "—"}</span>
                  {r.catatan ? <span>· {r.catatan}</span> : null}
                  {confirmDeleteId === r.id ? (
                    <>
                      <button
                        type="button"
                        aria-label={`Ya, minta hapus rekaman ${r.parameter} tanggal ${fmtDateShort(r.tanggal)}`}
                        disabled={fileRequest.isPending}
                        onClick={() => fileRequest.mutate({ type: "hapus", confirmed: true, recordId: r.id })}
                        className="rounded-full bg-[var(--rose)] px-3 py-1 font-semibold text-white disabled:opacity-50"
                      >
                        Ya, minta hapus
                      </button>
                      <button
                        type="button"
                        aria-label="Batalkan permintaan hapus rekaman medis"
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
                      aria-label={`Minta hapus rekaman ${r.parameter} tanggal ${fmtDateShort(r.tanggal)}`}
                      onClick={() => setConfirmDeleteId(r.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                    >
                      <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Minta hapus
                    </button>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {requests.length > 0 ? (
        <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]" aria-label="Permintaan rekam medis yang dicatat">
          <p className="text-xs font-semibold text-[var(--text)]">Permintaan rekam medis tercatat</p>
          {pending.length > 0 ? (
            <ul className="mt-1.5 space-y-1.5">
              {pending.map((r) => (
                <li key={r.id} className="rounded-lg bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--amber)]">
                  {requestLine(r)}
                  <span className="block text-xs font-medium text-[var(--amber)]">Permintaan dicatat — akan diterapkan agen</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-[var(--dim)]">Tidak ada permintaan yang menunggu.</p>
          )}
          {riwayat.length > 0 ? (
            <ul className="mt-1.5 space-y-1 text-xs text-[var(--dim)]">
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

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Entri manual</h4>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Tanggal pemeriksaan
          <input type="date" aria-label="Tanggal pemeriksaan rekam medis" value={manual.tanggal} onChange={(e) => setManual({ ...manual, tanggal: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Kategori
          <input type="text" aria-label="Kategori rekam medis" value={manual.kategori} onChange={(e) => setManual({ ...manual, kategori: e.target.value })} className={inputCls} maxLength={60} />
        </label>
        <label className={labelCls}>
          Parameter
          <input {...FIELDS.markHealthRecordRequest.records.parameter} type="text" aria-label="Parameter rekam medis" placeholder="mis. Kolesterol Total" value={manual.parameter} onChange={(e) => setManual({ ...manual, parameter: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Satuan
          <input {...FIELDS.markHealthRecordRequest.records.satuan} type="text" aria-label="Satuan rekam medis" placeholder="mis. mg/dL" value={manual.satuan} onChange={(e) => setManual({ ...manual, satuan: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Nilai angka
          <input {...FIELDS.markHealthRecordRequest.records.nilaiAngka} type="text" inputMode="decimal" aria-label="Nilai angka rekam medis" placeholder="mis. 210 atau 5,7" value={manual.nilaiAngka} onChange={(e) => setManual({ ...manual, nilaiAngka: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Nilai teks (bila bukan angka)
          <input {...FIELDS.markHealthRecordRequest.records.nilaiTeks} type="text" aria-label="Nilai teks rekam medis" placeholder="mis. Negatif" value={manual.nilaiTeks} onChange={(e) => setManual({ ...manual, nilaiTeks: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Rujukan minimum
          <input {...FIELDS.markHealthRecordRequest.records.rujukanMin} type="text" inputMode="decimal" aria-label="Rujukan minimum rekam medis" value={manual.rujukanMin} onChange={(e) => setManual({ ...manual, rujukanMin: e.target.value })} className={inputCls} />
        </label>
        <label className={labelCls}>
          Rujukan maksimum
          <input {...FIELDS.markHealthRecordRequest.records.rujukanMaks} type="text" inputMode="decimal" aria-label="Rujukan maksimum rekam medis" value={manual.rujukanMaks} onChange={(e) => setManual({ ...manual, rujukanMaks: e.target.value })} className={inputCls} />
        </label>
        <label className={`${labelCls} sm:col-span-2`}>
          Catatan (opsional)
          <input {...FIELDS.markHealthRecordRequest.records.catatan} type="text" aria-label="Catatan rekam medis" value={manual.catatan} onChange={(e) => setManual({ ...manual, catatan: e.target.value })} className={inputCls} />
        </label>
      </div>
      <button
        type="button"
        aria-label="Tambah baris formulir manual ke draf rekam medis"
        onClick={addManualToDraft}
        className="mt-3 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
      >
        Tambah ke draf
      </button>

      <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Tempel teks hasil lab</h4>
      <label className={labelCls}>
        Teks hasil lab (satu parameter per baris)
        <textarea
          {...FIELDS.draftLabRecords.text}
          aria-label="Tempel teks hasil lab untuk dibuatkan draf"
          placeholder={"Kolesterol Total: 210 mg/dL (< 200)\nGula Darah Puasa: 95 mg/dL (70 - 110)\nHbA1c: 5,7 %"}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          rows={5}
          className={inputCls}
        />
      </label>
      <button
        type="button"
        aria-label="Buat draf terstruktur dari teks hasil lab yang ditempel"
        disabled={draftFromText.isPending || !pasteText.trim()}
        onClick={() => draftFromText.mutate({ text: pasteText })}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
      >
        <FileCheck2 size={14} strokeWidth={1.5} aria-hidden />
        {draftFromText.isPending ? "Membaca teks…" : "Buat draf dari teks"}
      </button>

      {draft.length > 0 ? (
        <div className="mt-4 rounded-lg bg-[var(--surface2)] p-3 ring-1 ring-[var(--accent)]" aria-label="Pratinjau draf rekam medis yang dapat disunting">
          <p className="text-sm font-semibold text-[var(--text)]">Pratinjau draf — periksa &amp; sunting sebelum menyimpan</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">Draf ini BELUM tersimpan. Baris hanya dicatat sebagai permintaan setelah kamu menekan tombol konfirmasi di bawah.</p>
          <div className="mt-3 space-y-3">
            {draft.map((r, i) => (
              <div key={i} className="rounded-lg bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--dim)]">Baris {i + 1}</p>
                  <button
                    type="button"
                    aria-label={`Hapus baris draf ${i + 1} (${r.parameter || "tanpa parameter"})`}
                    onClick={() => setDraft((prev) => prev.filter((_, j) => j !== i))}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold text-[var(--rose)] ring-1 ring-[var(--border)]"
                  >
                    <Trash2 size={12} strokeWidth={1.5} aria-hidden /> Hapus baris
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className={labelCls}>
                    Tanggal
                    <input type="date" aria-label={`Tanggal baris draf ${i + 1}`} value={r.tanggal} onChange={(e) => setDraftCell(i, "tanggal", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Kategori
                    <input type="text" aria-label={`Kategori baris draf ${i + 1}`} value={r.kategori} onChange={(e) => setDraftCell(i, "kategori", e.target.value)} className={inputCls} maxLength={60} />
                  </label>
                  <label className={labelCls}>
                    Parameter
                    <input type="text" aria-label={`Parameter baris draf ${i + 1}`} value={r.parameter} onChange={(e) => setDraftCell(i, "parameter", e.target.value)} className={inputCls} maxLength={120} />
                  </label>
                  <label className={labelCls}>
                    Nilai angka
                    <input type="text" inputMode="decimal" aria-label={`Nilai angka baris draf ${i + 1}`} value={r.nilaiAngka} onChange={(e) => setDraftCell(i, "nilaiAngka", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Nilai teks
                    <input type="text" aria-label={`Nilai teks baris draf ${i + 1}`} value={r.nilaiTeks} onChange={(e) => setDraftCell(i, "nilaiTeks", e.target.value)} className={inputCls} maxLength={200} />
                  </label>
                  <label className={labelCls}>
                    Satuan
                    <input type="text" aria-label={`Satuan baris draf ${i + 1}`} value={r.satuan} onChange={(e) => setDraftCell(i, "satuan", e.target.value)} className={inputCls} maxLength={40} />
                  </label>
                  <label className={labelCls}>
                    Rujukan min
                    <input type="text" inputMode="decimal" aria-label={`Rujukan minimum baris draf ${i + 1}`} value={r.rujukanMin} onChange={(e) => setDraftCell(i, "rujukanMin", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Rujukan maks
                    <input type="text" inputMode="decimal" aria-label={`Rujukan maksimum baris draf ${i + 1}`} value={r.rujukanMaks} onChange={(e) => setDraftCell(i, "rujukanMaks", e.target.value)} className={inputCls} />
                  </label>
                  <label className={labelCls}>
                    Catatan
                    <input type="text" aria-label={`Catatan baris draf ${i + 1}`} value={r.catatan} onChange={(e) => setDraftCell(i, "catatan", e.target.value)} className={inputCls} maxLength={500} />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            aria-label="Konfirmasi dan simpan draf ke rekam medis sebagai permintaan"
            disabled={fileRequest.isPending}
            onClick={confirmDraft}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            <FileCheck2 size={16} strokeWidth={1.5} aria-hidden />
            {fileRequest.isPending ? "Mencatat…" : HEALTH_RECORD_CONFIRM_LABEL}
          </button>
        </div>
      ) : null}
    </div>
  );
}
