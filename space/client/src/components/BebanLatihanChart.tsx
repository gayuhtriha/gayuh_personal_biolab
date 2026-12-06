// Grafik Beban Latihan (WP-5 lanjutan, batas muat malas): satu-satunya
// pemakai pustaka grafik (Recharts) dari kartu Beban Latihan — dipisah
// ke berkas sendiri agar dapat dimuat malas (React.lazy) dari libC15,
// sehingga Recharts tidak masuk bundel awal. Isi grafik IDENTIK dengan
// sebelumnya: data, jenis, warna, sumbu, dan label tidak berubah.
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtAngkaAwam } from "../viewModels/libC02";
import { tooltipStyle } from "./libC12";

export function BebanLatihanChart({ seri }: { seri: { tanggal: string; label: string; trimp: number }[] }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[var(--dim)]">Beban harian 28 hari terakhir (TRIMP)</p>
      <div className="mt-1.5 h-40 w-full" role="img" aria-label="Grafik beban latihan harian 28 hari terakhir dalam TRIMP">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={seri} margin={{ top: 4, right: 6, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} minTickGap={28} />
            <YAxis tick={{ fontSize: 9, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [fmtAngkaAwam(Number(v ?? 0)), "TRIMP"]} />
            <Area type="monotone" dataKey="trimp" stroke="var(--cyan)" fill="var(--cyan)" fillOpacity={0.22} strokeWidth={2} name="TRIMP" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
