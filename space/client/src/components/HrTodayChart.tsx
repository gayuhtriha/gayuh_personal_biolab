// Grafik detak jantung hari ini (WP-5 lanjutan, batas muat malas):
// satu-satunya pemakai pustaka grafik (Recharts) dari kartu Detak
// Jantung di At a Glance — dipisah ke berkas sendiri agar dapat dimuat
// malas (React.lazy) dari libC18, sehingga Recharts tidak masuk bundel
// awal. Isi grafik IDENTIK dengan sebelumnya: data, jenis, warna,
// sumbu, dan label tidak berubah.
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { HR_AXIS_PROPS, HR_TICKS, fmtMenitKeJam, hrTooltipLabel } from "../viewModels/libC01";
import { tooltipStyle } from "./libC12";

export function HrTodayChart({ hrData }: { hrData: { t: string; m: number; hr: number | null }[] }) {
  return (
    <div className="h-20 w-full" role="img" aria-label="Grafik detak jantung sepanjang hari ini, skala waktu WIB">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={hrData} margin={{ top: 2, right: HR_AXIS_PROPS.chartMarginRight, bottom: 0, left: -22 }}>
          <XAxis type="number" dataKey="m" domain={[0, 1440]} ticks={HR_TICKS.map((tk) => tk.m)} interval={HR_AXIS_PROPS.interval} minTickGap={HR_AXIS_PROPS.minTickGap} tickFormatter={(v: unknown) => HR_TICKS.find((tk) => tk.m === Number(v))?.label ?? fmtMenitKeJam(Number(v))} tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v: unknown) => [`${String(v ?? "—")} bpm`, "Detak jantung"]}
            labelFormatter={(_l: unknown, p: unknown) => {
              const arr = p as { payload?: { t: string } }[] | undefined;
              return hrTooltipLabel(arr?.[0]?.payload ?? null);
            }}
          />
          <Area type="monotone" dataKey="hr" stroke="var(--rose)" fill="var(--rose)" fillOpacity={0.18} strokeWidth={1.8} dot={false} connectNulls={false} name="Detak jantung" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
