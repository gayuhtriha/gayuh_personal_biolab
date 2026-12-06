// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 14 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Moon, Sun } from "lucide-react";
import { api } from "../api";
import type { ApiRequest } from "../api";
import { bahasaAwamTeks, wawasanStripView } from "../viewModels/libC02";
import type { KartuBarisVM, KartuHarian, KonteksHidup, WawasanAtAGlance, WawasanCardVM } from "../viewModels/libC02";
import { kartuHarianView } from "../viewModels/libC03";
import { konteksHidupView } from "../viewModels/libC05";
import { WAWASAN_TOMBOL_DETAIL_CLASS } from "../viewModels/libC08";
import { fmtTanggalLogger, lifeEventPresetsOf, loggerKelasUntukPreset } from "./libC10";

// ---------- Gelombang 2: strip "Wawasan Hari Ini" ----------
// Elemen pertama dashboard (SPEC_UI_GELOMBANG2 Bagian 1.2) dengan
// tampilan RAMPING (mandat user 2026-12-02): chip tingkat (selalu
// KATA) + judul makna + angka kunci sebagai sorotan visual besar +
// SATU baris ringkas pendek. Detail lengkap (ringkasan utuh bahasa
// awam, saran, dasar data awam) masuk expander "Lihat detail" per
// kartu, tertutup secara default — pola yang sama seperti expander
// "Angka Rinci Hari Ini". (Kartu skenario hutang 7 hari ke depan
// tidak lagi dirender sejak keputusan user 2026-12-02 23:03 — lihat
// penyaringan di wawasanStripView; pemetaan label verbatimnya di
// view-model dipertahankan apa adanya.) UI tidak mengarang kartu
// pengganti: blok kosong → komponen ini tidak dirender.
// Audit UX keterbacaan 2026-12-02 23:03 (perbaikan presentasi murni):
// tombol "Lihat detail" kini MENEMPEL DI DASAR kartu (kelas bersama
// WAWASAN_TOMBOL_DETAIL_CLASS, mt-auto) supaya baris tombol sejajar
// antar kartu dalam satu baris grid walau isi kartu beda tinggi —
// sebelumnya tombol melayang mengikuti panjang isi masing-masing.
export function WawasanCard({ vm, utama }: { vm: WawasanCardVM; utama?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      aria-label={vm.judul}
      className={`flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)] ${utama ? "lg:col-span-2" : ""}`}
      style={{
        ...(vm.bingkaiPutus ? { border: "1px dashed var(--border)" } : {}),
        ...(vm.aksenVar ? { borderLeft: `3px solid ${vm.aksenVar}` } : {}),
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-2xs ${vm.chipClass}`}>{vm.chipText}</span>
        {vm.labelChip ? (
          <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{vm.labelChip}</span>
        ) : null}
      </div>
      <h3 className={`mt-2 text-base leading-snug text-[var(--text)] font-semibold`}>{vm.judul}</h3>
      {vm.sorotanNilai ? (
        <p className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{vm.sorotanNilai}</span>
          {vm.sorotanLabel ? <span className="text-xs leading-snug text-[var(--dim)]">{vm.sorotanLabel}</span> : null}
        </p>
      ) : null}
      {vm.sorotanTambahan ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{vm.sorotanTambahan}</p>
      ) : null}
      {vm.ringkasPendek ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ringkasPendek}</p>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Lihat"} detail wawasan: ${vm.judul}`}
        onClick={() => setOpen((v) => !v)}
        className={WAWASAN_TOMBOL_DETAIL_CLASS}
      >
        {open ? "Tutup detail" : "Lihat detail"}
        <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">{vm.ringkasan}</p>
          {vm.konteksRentang ? (
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.konteksRentang.charAt(0).toUpperCase() + vm.konteksRentang.slice(1)}.</p>
          ) : null}
          {vm.saran ? (
            <p className="text-sm leading-relaxed text-[var(--text)]">
              <span className="mr-1.5 text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Saran</span>
              {vm.saran}
            </p>
          ) : null}
          {vm.dasarAwam ? (
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.dasarAwam}</p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function WawasanStrip({ block }: { block: WawasanAtAGlance | null | undefined }) {
  const items = wawasanStripView(block);
  if (items.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Wawasan hari ini">
      {items.map((vm, i) => (
        <WawasanCard key={vm.id} vm={vm} utama={i === 0} />
      ))}
    </div>
  );
}

// ---------- Gelombang Cuaca + Kartu Harian: kartu "Hari ini sebaiknya bagaimana" ----------
// Tepat di bawah strip Wawasan Hari Ini (SPEC_UI_GELOMBANG_CUACA).
// Render MURNI dari blok kartuHarian lewat kartuHarianView: judul dari
// blok, baris pagi (maks 3) dengan teks + label sumber persis blok +
// sorotan angka kunci, item sore sebagai sub-bagian terpisah berlabel
// "Sore ini", dan expander "Mengapa saya melihat ini?" berisi alasan
// per baris, konteks cuaca (hanya di expander untuk status
// konteks-literatur, dengan atribusi blok), dan catatan blok. Blok
// absen → kartu tidak dirender sama sekali; pagiKosong → alasan blok
// apa adanya dan nol baris pagi.
export function KartuLabelSumber({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{label}</span>
  );
}

export function KartuHarianBarisItem({ baris }: { baris: KartuBarisVM }) {
  return (
    <li className="border-b border-[var(--border)] py-3 first:pt-2 last:border-0 last:pb-0">
      {baris.sorotan.length > 0 ? (
        <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          {baris.sorotan.map((s) => (
            <span key={s.label} className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{s.nilai}</span>
              <span className="text-xs text-[var(--dim)]">{s.label}</span>
            </span>
          ))}
        </p>
      ) : null}
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{baris.teks}</p>
      <p className="mt-1.5"><KartuLabelSumber label={baris.labelSumber} /></p>
    </li>
  );
}

export function KartuHarianCard({ block }: { block: KartuHarian | null | undefined }) {
  const vm = kartuHarianView(block);
  const [open, setOpen] = useState(false);
  if (!vm.tampil || !vm.judul) return null;
  const alasanBaris = vm.pagi.filter((b) => b.alasan);
  const adaExpander = alasanBaris.length > 0 || vm.sore?.alasan || vm.ditekanTeks.length > 0 || vm.cuaca?.teks || vm.catatan;
  return (
    <section aria-label={vm.judul} className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Sun size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">{vm.judul}</h3>
      </div>
      {vm.pagiKosong ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{vm.alasanPagiKosong}</p>
      ) : (
        <ul>
          {vm.pagi.map((b) => (
            <KartuHarianBarisItem key={b.id} baris={b} />
          ))}
          {(vm.cuaca?.polaBaris ?? []).map((b) => (
            <KartuHarianBarisItem key={b.id} baris={b} />
          ))}
        </ul>
      )}
      {vm.sore ? (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <p className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">
            <Moon size={13} strokeWidth={1.5} aria-hidden /> Sore ini
          </p>
          {(vm.sore.targetTidurJam || vm.sore.jamKopiTerakhir) ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {vm.sore.targetTidurJam ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.sore.targetTidurJam}</span>
                  <span className="text-xs text-[var(--dim)]">target tidur malam ini</span>
                </span>
              ) : null}
              {vm.sore.jamKopiTerakhir ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.sore.jamKopiTerakhir}</span>
                  <span className="text-xs text-[var(--dim)]">kopi terakhir hari ini</span>
                </span>
              ) : null}
            </p>
          ) : null}
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.sore.teks}</p>
          {vm.sore.labelSumber ? (
            <p className="mt-1.5"><KartuLabelSumber label={vm.sore.labelSumber} /></p>
          ) : null}
        </div>
      ) : null}
      {adaExpander ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Tutup" : "Buka"} penjelasan: Mengapa saya melihat ini?`}
            onClick={() => setOpen((v) => !v)}
            className="mt-3 inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-1 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Mengapa saya melihat ini?
            <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open ? (
            <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">
              {alasanBaris.length > 0 ? (
                <ul className="space-y-1.5">
                  {alasanBaris.map((b) => (
                    <li key={b.id} className="text-xs leading-relaxed text-[var(--dim)]">{b.alasan}</li>
                  ))}
                </ul>
              ) : null}
              {vm.sore?.alasan ? (
                <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.sore.alasan}</p>
              ) : null}
              {vm.ditekanTeks.length > 0 ? (
                <ul className="space-y-1.5">
                  {vm.ditekanTeks.map((s, i) => (
                    <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{s}</li>
                  ))}
                </ul>
              ) : null}
              {vm.cuaca?.teks ? (
                <div>
                  <p className="text-sm leading-relaxed text-[var(--dim)]">{vm.cuaca.teks}</p>
                  {vm.cuaca.labelSumber ? (
                    <p className="mt-1.5"><KartuLabelSumber label={vm.cuaca.labelSumber} /></p>
                  ) : null}
                  {vm.cuaca.atribusi ? (
                    <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{vm.cuaca.atribusi}</p>
                  ) : null}
                </div>
              ) : null}
              {vm.catatan ? (
                <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

// ---------- Program Blueprint v2.0: komponen kartu ----------
// Semua kartu render MURNI dari view-model blok (salinan identik
// server): angka & teks dari blok pipeline, kartu ramping (judul +
// angka kunci + satu baris, rincian di expander), kontrol baru
// berukuran sentuh ≥44px, warna status selalu disertai kata.
export const BLUEPRINT_CARD_CLASS = "mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]";

export function BlueprintExpander({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Tutup" : "Buka"} rincian: ${label}`}
        onClick={() => setOpen((v) => !v)}
        className="mt-2 inline-flex min-h-[44px] items-center gap-1 self-start rounded-lg px-1 text-xs font-semibold text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {label}
        <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? <div className="mt-1 space-y-2.5 border-t border-[var(--border)] pt-3">{children}</div> : null}
    </>
  );
}

export function BlueprintCardHead({ icon, title, chip }: { icon: React.ReactNode; title: string; chip?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[var(--accent)]" aria-hidden>{icon}</span>
      <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
      {chip}
    </div>
  );
}

// Baris halus Konteks Hidup (M6): hanya tampil bila blok membawa
// saran tag pemicu atau kandidat pulih; selain itu tidak dirender.
// SI-39 (D167-G): peta label saran Konteks Hidup -> preset logger.
// Label saran pipeline adalah label bebas; hanya yang memetakan
// persis ke satu preset yang menjadi pintasan ketuk (perilaku
// identik dengan baris ketuk-cepat Jurnal: sumber ketuk_satu,
// terkonfirmasi). Label lain tetap teks biasa.
export const SARAN_TAG_KE_PRESET: Record<string, string> = {
  "Kurang fit": "sakit",
  "Kerjaan padat": "kerja_larut",
  "Makan kemalaman": "makan_larut",
  "Begadang": "catatan_bebas",
};

export function KonteksHidupBaris({ block }: { block: KonteksHidup | null | undefined }) {
  const queryClient = useQueryClient();
  const vm = konteksHidupView(block);
  const [strukTag, setStrukTag] = useState<string | null>(null);
  const ketukTag = useMutation({
    mutationFn: async (payload: ApiRequest<typeof api, "markLifeEventRequest">) => await api.markLifeEventRequest(payload),
    onSuccess: (_res, payload) => {
      const p = lifeEventPresetsOf(null).find((x) => x.id === payload.tipe);
      setStrukTag(`Tercatat: ${p?.label ?? payload.tipe} · ${fmtTanggalLogger(payload.tanggal)} — menunggu dieksekusi agen pada sinkron berikutnya.`);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    },
  });
  if (!vm.tampil) return null;
  const tanggalBlok = block?.tanggal ?? null;
  return (
    <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]" role="note" aria-label="Konteks hidup">
      {vm.kandidatTeks ? (
        <p className="text-sm leading-relaxed text-[var(--text)]">{vm.kandidatTeks}</p>
      ) : null}
      {vm.saranTag.length > 0 ? (
        <p className="text-sm leading-relaxed text-[var(--text)]">
          Hari ini beberapa angkamu jauh dari kebiasaanmu. Mungkin ada sebabnya — ketuk untuk mencatatnya:{" "}
          <span className="mt-1 flex flex-wrap gap-1.5">
            {vm.saranTag.map((tg) => {
              const presetId = SARAN_TAG_KE_PRESET[tg];
              const preset = presetId ? lifeEventPresetsOf(null).find((x) => x.id === presetId) : null;
              return preset && tanggalBlok ? (
                <button
                  key={tg}
                  type="button"
                  aria-label={`Catat konteks ${preset.label} untuk ${fmtTanggalLogger(tanggalBlok)}`}
                  disabled={ketukTag.isPending}
                  onClick={() => ketukTag.mutate({
                    kind: "tambah",
                    tanggal: tanggalBlok,
                    tipe: preset.id,
                    label: preset.label,
                    ...(loggerKelasUntukPreset(preset.id) ? { kelas: loggerKelasUntukPreset(preset.id) as string } : {}),
                    sumber: "ketuk_satu",
                    statusKonfirmasi: "terkonfirmasi",
                    asalPemicu: "ketuk_satu",
                    confirmed: true,
                    kecualikanBaseline: preset.kecualikanDefault,
                  })}
                  className="inline-flex min-h-[32px] items-center rounded-full bg-[var(--surface2)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--accent)] disabled:opacity-50"
                >
                  {tg}
                </button>
              ) : (
                <span key={tg} className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-medium text-[var(--dim)] ring-1 ring-[var(--border)]">{tg}</span>
              );
            })}
          </span>
        </p>
      ) : null}
      {strukTag ? <p className="mt-1.5 text-xs font-medium text-[var(--accent)]" role="status">{strukTag}</p> : null}
      {vm.sinyal.length > 0 ? (
        <ul className="mt-1.5 space-y-0.5">
          {vm.sinyal.map((s, i) => (
            <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(s) ?? s}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
