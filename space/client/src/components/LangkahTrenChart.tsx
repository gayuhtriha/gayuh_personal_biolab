// Grafik Langkah per Hari di Dashboard (WP-5 lanjutan, batas muat
// malas): satu-satunya pemakai pustaka grafik (Recharts) dari tampilan
// awal Dashboard — dipisah ke berkas sendiri agar dapat dimuat malas
// (React.lazy) dari libC37, sehingga Recharts tidak masuk bundel awal.
// Isi grafik IDENTIK dengan sebelumnya: data, jenis, warna, sumbu,
// garis rata-rata, dan label tidak berubah.
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Day } from "../viewModels/libC01";
import type { LifeEventMarkers } from "./libC10";
import { ChartCard, ChartTickWithCompleteness, nf, tooltipStyle } from "./libC12";

export function LangkahTrenChart({ trenDays, avgSteps, completenessByTick, dotsByTick, lifeMarkersByTick, todayStrClient, trenLabel, footer }: {
  trenDays: (Day & { tick: string; sleepH: number | null })[];
  avgSteps: number | null;
  completenessByTick: Map<string, Day>;
  dotsByTick: Map<string, { malamColor: string; siangColor: string }>;
  lifeMarkersByTick: Map<string, LifeEventMarkers>;
  todayStrClient: string;
  trenLabel: (l: unknown) => string;
  footer?: string;
}) {
  return (
    <ChartCard title="Langkah per Hari" unit="langkah" footer={footer}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={trenDays} margin={{ top: 4, right: 6, bottom: 0, left: -14 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="tick" height={46} interval={0} tick={<ChartTickWithCompleteness completenessByTick={completenessByTick} dotsByTick={dotsByTick} lifeMarkersByTick={lifeMarkersByTick} todayStr={todayStrClient} />} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [nf.format(Number(v ?? 0)), "Langkah"]} labelFormatter={trenLabel} />
          {avgSteps != null ? <ReferenceLine y={avgSteps} stroke="var(--dim)" strokeDasharray="4 4" label={{ value: "Rata-rata", position: "insideTopRight", fontSize: 10, fill: "var(--dim)" }} /> : null}
          <Area type="monotone" dataKey="steps" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.22} strokeWidth={2} name="Langkah" />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
