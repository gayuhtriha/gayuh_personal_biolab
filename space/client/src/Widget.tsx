import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { widgetId, widgetSize } from "./spaceTarget";
import { semuaKartuPlugin, sinyalUtamaPlugin } from "./viewModels/pluginsView";

const nf = new Intl.NumberFormat("id-ID");

// D181-G poin 2(b): batas karakter baris sinyal pada varian
// medium/kecil widget. Lebar isi varian medium 336px pada huruf
// 11px memuat ±60 karakter; batas 52 memberi margin aman supaya
// string yang dirender benar-benar muat satu baris (isi gulir
// elemen tidak melebihi kotaknya). Teks yang lebih panjang
// dipotong dengan elipsis; teks penuh tetap ada di atribut title.
const BATAS_KARAKTER_SINYAL_WIDGET = 52;

function potongTeksSinyal(teks: string): string {
  return teks.length <= BATAS_KARAKTER_SINYAL_WIDGET
    ? teks
    : `${teks.slice(0, BATAS_KARAKTER_SINYAL_WIDGET - 1)}…`;
}

export function Widget() {
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}) });
  const today = dash.data?.days[dash.data.days.length - 1];
  // Aturan judul yang sama dengan kartu dashboard (Step 0.4): "Hari Ini"
  // hanya bila baris terakhir memang tanggal hari ini (Asia/Jakarta).
  const isToday = dash.data?.todayCard?.isToday ?? false;
  const isSmall = widgetSize === "small" || widgetSize === "watch" || widgetSize === "watch_round";
  // D181-G poin 2(b): varian besar (360x360) punya ruang vertikal cukup
  // untuk baris sinyal utuh; varian medium (360x168) tidak — di sana
  // baris sinyal dipangkas satu baris (lihat baris sinyal di bawah).
  const isLarge = widgetSize === "large";

  if (dash.isPending) {
    return (
      <div className="grid h-screen w-screen place-items-center overflow-hidden bg-[#000000] p-3 text-center" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "small"}>
        <p className="text-sm text-[var(--dim)]">Memuat…</p>
      </div>
    );
  }

  if (!today) {
    return (
      <div className="grid h-screen w-screen place-items-center overflow-hidden bg-[#000000] p-3 text-center" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "small"}>
        <div>
          <p className="font-display text-lg font-semibold text-[var(--text)]">Garmin</p>
          <p className="text-xs text-[var(--dim)]">Belum ada data</p>
        </div>
      </div>
    );
  }

  const sleepH = today.sleepSeconds != null ? (today.sleepSeconds / 3600).toLocaleString("id-ID", { maximumFractionDigits: 1 }) : "—";
  // WP-9 (D179-G): sinyal plugin utama (null = tidak ada sinyal
  // aktif yang datanya tersedia).
  const sinyalUtama = dash.data ? sinyalUtamaPlugin(semuaKartuPlugin(dash.data)) : null;

  if (isSmall) {
    return (
      <div className="flex h-screen w-screen min-w-0 flex-col justify-center overflow-hidden bg-[#000000] p-3" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "small"}>
        <p className="text-2xs font-semibold uppercase tracking-wider text-[var(--dim)]">{isToday ? "Langkah Hari Ini" : "Langkah Terakhir"}</p>
        <p className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{nf.format(today.steps ?? 0)}</p>
        <p className="mt-2 text-xs text-[var(--dim)]">
          Detak istirahat {today.restingHeartRate ?? "—"} bpm · Tidur {sleepH} jam
        </p>
        <p className="text-xs text-[var(--dim)]">Body Battery {today.bodyBatteryLatest ?? "—"}</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen min-w-0 flex-col justify-center overflow-hidden bg-[#000000] p-3" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "medium"}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Garmin · {isToday ? "Hari Ini" : "Data Terakhir"}</p>
        <p className="text-micro text-[var(--dim)]">Target {nf.format(today.stepGoal ?? 0)}</p>
      </div>
      <p className={`font-display font-semibold leading-none text-[var(--text)] ${isLarge ? "mt-0.5 text-4xl" : "mt-0 text-3xl"}`}>
        {nf.format(today.steps ?? 0)} <span className="text-base font-medium text-[var(--dim)]">langkah</span>
      </p>
      <div className={`grid grid-cols-3 gap-1.5 text-center ${isLarge ? "mt-2" : "mt-1.5"}`}>
        <div className={`rounded-lg bg-[var(--surface)] px-1 ring-1 ring-[var(--border)] ${isLarge ? "py-1.5" : "py-1"}`}>
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--rose)" }}>Detak Istirahat</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{today.restingHeartRate ?? "—"} <span className="text-2xs text-[var(--dim)]">bpm</span></p>
        </div>
        <div className={`rounded-lg bg-[var(--surface)] px-1 ring-1 ring-[var(--border)] ${isLarge ? "py-1.5" : "py-1"}`}>
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--sky)" }}>Tidur</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{sleepH} <span className="text-2xs text-[var(--dim)]">jam · {today.sleepScore ?? "—"}</span></p>
        </div>
        <div className={`rounded-lg bg-[var(--surface)] px-1 ring-1 ring-[var(--border)] ${isLarge ? "py-1.5" : "py-1"}`}>
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--lime)" }}>Body Battery</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{today.bodyBatteryLatest ?? "—"} <span className="text-2xs text-[var(--dim)]">/ {today.bodyBatteryMax ?? "—"}</span></p>
        </div>
      </div>
      <p className={`text-2xs text-[var(--dim)] ${isLarge ? "mt-1.5" : "mt-1"}`}>Variasi detak jantung {today.hrvLastNightAvg ?? "—"} ms · Stres {today.stressAvg ?? "—"}</p>
      {/* WP-9 (D179-G): SATU baris sinyal aktif utama dari plugin
          (perhatian tertinggi yang datanya ada). Bila tidak ada
          sinyal aktif, baris ini absen secara jujur.
          D181-G poin 2(b): pada varian medium (360x168) teks sinyal
          panjang (mis. FP-02) membungkus beberapa baris dan mendorong
          3 elemen keluar bingkai (audit build f41835ce: kepala +
          target + baris sinyal sendiri). Di sana baris dipangkas
          menjadi SATU baris + min-w-0 (wadah fleksibel boleh
          menyusut) supaya tidak meluap; teks lengkap tetap utuh
          di atribut title. Pemotongan dilakukan pada TEKSNYA
          (fungsi lokal potongTeksSinyal di bawah): truncate CSS
          dan line-clamp-1 sama-sama sempat dicoba, tetapi
          pemeriksa luapan audit tetap menandai elemen yang isi
          gulirnya melebihi kotaknya (teks terpotong CSS dihitung
          meluap), jadi string yang dirender memang harus muat
          satu baris secara harfiah.
          Varian besar (isLarge) tidak dipangkas — ruangnya cukup dan
          teks tampil utuh seperti sebelumnya. Isi teks, angka, dan
          logika pemilihan sinyal TIDAK berubah. */}
      {sinyalUtama ? (
        <p
          title={`Sinyal aktif: ${sinyalUtama}`}
          className="mt-1 min-w-0 text-2xs font-medium leading-snug text-[var(--amber)]"
        >
          {isLarge ? `Sinyal aktif: ${sinyalUtama}` : potongTeksSinyal(`Sinyal aktif: ${sinyalUtama}`)}
        </p>
      ) : null}
    </div>
  );
}
