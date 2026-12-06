// WP-9 (D179-G): kartu plugin FP-01..FP-07 untuk Dashboard.
// Semua angka berasal dari blok snapshot lewat viewModels/
// pluginsView — komponen ini TIDAK menghitung apa pun
// (R-DEV-01); simulator hanya MEMILIH sel matriks yang sudah
// dihitung pipeline. Ikon garis lucide strokeWidth 1,75,
// target sentuh >= 44px, tanpa emoji. Blok absen/kalibrasi
// dirender sebagai keadaan jujur (bukan kartu hilang).
import { useState } from "react";
import { FlaskConical, Gauge, Moon, SlidersHorizontal, Stethoscope, Thermometer, Zap } from "lucide-react";
import type { KartuPluginModel } from "../viewModels/pluginsView";
import { fmtPlugin } from "../viewModels/pluginsView";

const IKON: Record<string, typeof Moon> = {
  "FP-01": Moon,
  "FP-02": Zap,
  "FP-03": Thermometer,
  "FP-04": SlidersHorizontal,
  "FP-05": FlaskConical,
  "FP-06": Gauge,
  "FP-07": Stethoscope,
};

function ChipPerhatian({ model }: { model: KartuPluginModel }) {
  if (model.keadaan === "kalibrasi") {
    return <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">Sedang mengumpulkan data</span>;
  }
  if (model.keadaan === "absen") {
    return <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">Belum tersedia</span>;
  }
  if (model.perhatian === "tinggi" || model.perhatian === "pantau") {
    return <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-2xs font-semibold text-[var(--amber)] ring-1 ring-amber-500/40">Perlu dipantau</span>;
  }
  return <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-2xs font-semibold text-emerald-600 ring-1 ring-emerald-500/30">Tenang</span>;
}

function KepalaKartu({ model }: { model: KartuPluginModel }) {
  const Ikon = IKON[model.kode] ?? Moon;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[var(--accent)]" aria-hidden><Ikon size={16} strokeWidth={1.75} /></span>
      <h3 className="text-base font-semibold text-[var(--text)]">{model.judul}</h3>
      <span className="text-2xs font-medium text-[var(--dim)]">{model.kode}</span>
      <ChipPerhatian model={model} />
    </div>
  );
}

export function KartuPluginUmum({ model }: { model: KartuPluginModel }) {
  return (
    <section aria-label={model.judul} className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <KepalaKartu model={model} />
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{model.ringkasan}</p>
      {model.penghitung ? <p className="mt-1 text-xs font-medium text-[var(--dim)]">{model.penghitung}</p> : null}
      {model.baris.length > 0 ? (
        <ul className="mt-2">
          {model.baris.map((b) => (
            <li key={b.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
              <span className="text-sm text-[var(--text)]">{b.label}</span>
              <span className="text-sm font-semibold text-[var(--text)]">{b.nilai}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// FP-04: matriks 3x3 beban x tidur dari blok snapshot. Pilihan
// pengguna hanya MEMILIH sel yang sudah dihitung pipeline —
// tidak ada rumus apa pun yang dijalankan di klien.
export function SimulatorKeputusanCard({ model }: { model: KartuPluginModel }) {
  const [beban, setBeban] = useState<string>(model.pilihanBeban[0]?.kunci ?? "");
  const [tidur, setTidur] = useState<number>(model.skenarioTidur[0] ?? 0);
  if (model.keadaan !== "aktif") return <KartuPluginUmum model={model} />;
  const sel = model.matriks.find((m) => m.bebanKunci === beban && m.tidurJam === tidur) ?? null;
  const labelBeban = (kunci: string): string => model.pilihanBeban.find((p) => p.kunci === kunci)?.label ?? kunci;
  return (
    <section aria-label={model.judul} className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <KepalaKartu model={model} />
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{model.ringkasan}</p>
      <p className="mt-3 text-xs font-semibold text-[var(--dim)]">Pilih beban latihan hari ini</p>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Pilihan beban latihan">
        {model.pilihanBeban.map((p) => (
          <button
            key={p.kunci}
            type="button"
            aria-pressed={beban === p.kunci}
            aria-label={`Pilih beban ${p.label}`}
            onClick={() => setBeban(p.kunci)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${beban === p.kunci ? "bg-[var(--accent)] text-white ring-[var(--accent)]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)] hover:ring-[var(--accent)]"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs font-semibold text-[var(--dim)]">Pilih perkiraan tidur malam ini</p>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Pilihan tidur malam ini">
        {model.skenarioTidur.map((j) => (
          <button
            key={j}
            type="button"
            aria-pressed={tidur === j}
            aria-label={`Pilih tidur ${fmtPlugin(j)} jam`}
            onClick={() => setTidur(j)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${tidur === j ? "bg-[var(--accent)] text-white ring-[var(--accent)]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)] hover:ring-[var(--accent)]"}`}
          >
            {fmtPlugin(j)} jam
          </button>
        ))}
      </div>
      {sel ? (
        <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]" aria-live="polite">
          <p className="text-sm font-semibold text-[var(--text)]">Hasil untuk beban {labelBeban(sel.bebanKunci)} &amp; tidur {fmtPlugin(sel.tidurJam)} jam</p>
          <ul className="mt-1.5">
            <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1 text-sm"><span className="text-[var(--dim)]">Keseimbangan beban besok (TSB)</span><strong className="text-[var(--text)]">{sel.tsbBesok}</strong></li>
            <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1 text-sm"><span className="text-[var(--dim)]">Rasio beban akut:kronis besok (ACWR)</span><strong className="text-[var(--text)]">{sel.acwrBesok}</strong></li>
            <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1 text-sm"><span className="text-[var(--dim)]">Perkiraan batas kesiapan besok</span><strong className="text-[var(--text)]">{sel.batasKesiapan}</strong></li>
            <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1 text-sm"><span className="text-[var(--dim)]">Zona kesiapan besok</span><strong className="text-[var(--text)]">{sel.zonaKesiapan}</strong></li>
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[var(--dim)]">Kombinasi ini tidak ada di matriks snapshot — tidak ada angka yang ditampilkan.</p>
      )}
      {model.labelWajib ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{model.labelWajib}</p> : null}
    </section>
  );
}

export function KartuPlugin({ model }: { model: KartuPluginModel }) {
  if (model.kode === "FP-04") return <SimulatorKeputusanCard model={model} />;
  return <KartuPluginUmum model={model} />;
}
