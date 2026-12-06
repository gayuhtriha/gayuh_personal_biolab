import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { widgetId, widgetSize } from "./spaceTarget";

const nf = new Intl.NumberFormat("id-ID");

export function Widget() {
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.getDashboard({}) });
  const today = dash.data?.days[dash.data.days.length - 1];
  // Aturan judul yang sama dengan kartu dashboard (Step 0.4): "Hari Ini"
  // hanya bila baris terakhir memang tanggal hari ini (Asia/Jakarta).
  const isToday = dash.data?.todayCard?.isToday ?? false;
  const isSmall = widgetSize === "small" || widgetSize === "watch" || widgetSize === "watch_round";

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

  if (isSmall) {
    return (
      <div className="flex h-screen w-screen flex-col justify-center overflow-hidden bg-[#000000] p-3" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "small"}>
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
    <div className="flex h-screen w-screen flex-col justify-center overflow-hidden bg-[#000000] p-3" data-widget={widgetId ?? "default"} data-widget-size={widgetSize ?? "medium"}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-micro font-semibold uppercase tracking-wider text-[var(--dim)]">Garmin · {isToday ? "Hari Ini" : "Data Terakhir"}</p>
        <p className="text-micro text-[var(--dim)]">Target {nf.format(today.stepGoal ?? 0)}</p>
      </div>
      <p className="font-display mt-0.5 text-4xl font-semibold leading-none text-[var(--text)]">
        {nf.format(today.steps ?? 0)} <span className="text-base font-medium text-[var(--dim)]">langkah</span>
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg bg-[var(--surface)] px-1 py-1.5 ring-1 ring-[var(--border)]">
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--rose)" }}>Detak Istirahat</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{today.restingHeartRate ?? "—"} <span className="text-2xs text-[var(--dim)]">bpm</span></p>
        </div>
        <div className="rounded-lg bg-[var(--surface)] px-1 py-1.5 ring-1 ring-[var(--border)]">
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--sky)" }}>Tidur</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{sleepH} <span className="text-2xs text-[var(--dim)]">jam · {today.sleepScore ?? "—"}</span></p>
        </div>
        <div className="rounded-lg bg-[var(--surface)] px-1 py-1.5 ring-1 ring-[var(--border)]">
          <p className="text-micro font-semibold uppercase" style={{ color: "var(--lime)" }}>Body Battery</p>
          <p className="font-display text-lg font-semibold leading-tight text-[var(--text)]">{today.bodyBatteryLatest ?? "—"} <span className="text-2xs text-[var(--dim)]">/ {today.bodyBatteryMax ?? "—"}</span></p>
        </div>
      </div>
      <p className="mt-1.5 text-2xs text-[var(--dim)]">Variasi detak jantung {today.hrvLastNightAvg ?? "—"} ms · Stres {today.stressAvg ?? "—"}</p>
    </div>
  );
}
