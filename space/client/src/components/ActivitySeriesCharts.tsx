// Grafik seri aktivitas (WP-5 lanjutan, batas muat malas): pemakai
// pustaka grafik (Recharts) dari halaman detail aktivitas — dipisah ke
// berkas sendiri agar dapat dimuat malas (React.lazy) dari libC20,
// sehingga Recharts tidak masuk bundel awal (libC20 juga memuat helper
// murni yang dipakai sinkron oleh panel chat). Isi grafik IDENTIK
// dengan sebelumnya: data, jenis, warna, sumbu, dan label tidak berubah.
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, fmtPaceTick, tooltipStyle } from "./libC12";

export function ActivitySeriesCharts({ seriesData, showElev, hasElev }: { seriesData: { km: number; hr: number | null; pace: number | null; elev: number | null }[]; showElev: boolean; hasElev: boolean }) {
  return (
    <section aria-label="Grafik aktivitas" className={`mt-4 grid grid-cols-1 gap-3 ${showElev ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
      <ChartCard title="Detak Jantung" unit="bpm vs jarak (km)">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${String(v ?? "—")} bpm`, "HR"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
            <Area type="monotone" dataKey="hr" stroke="var(--rose)" fill="var(--rose)" fillOpacity={0.18} strokeWidth={2} name="HR" connectNulls />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title="Pace" unit="mnt/km vs jarak (km)" footer="Semakin rendah semakin cepat.">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} reversed domain={["auto", "auto"]} tickFormatter={(v: unknown) => fmtPaceTick(Number(v))} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [v == null ? "—" : `${fmtPaceTick(Number(v))} /km`, "Pace"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
            <Area type="monotone" dataKey="pace" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.18} strokeWidth={2} name="Pace" connectNulls />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
      {showElev ? (
      <ChartCard title="Elevasi" unit="m vs jarak (km)" footer={hasElev ? undefined : "Tidak ada data elevasi untuk aktivitas ini."}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={seriesData} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="km" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [`${v == null ? "—" : Math.round(Number(v))} m`, "Elevasi"]} labelFormatter={(l: unknown) => `Km ${String(l)}`} />
            <Area type="monotone" dataKey="elev" stroke="var(--lime)" fill="var(--lime)" fillOpacity={0.2} strokeWidth={2} name="Elevasi" connectNulls />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
      ) : null}
    </section>
  );
}
