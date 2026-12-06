// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 13 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { Activity, Bike, ChevronDown, CircleDot, Dumbbell, Footprints, Waves } from "lucide-react";
import { bahasaAwamTeks } from "../viewModels/libC02";
import { STRAIN_QUADRANT_GLOSS, fmtTanggalId, strainCardView } from "../viewModels/libC06";
import type { AmbientStatus, AmbientStrain, PhysicalStrain, SportsSummary, StrainQuadrant } from "../viewModels/libC06";
import { ambientCardView, ambientCellDetail, sportsSummaryCardView } from "../viewModels/libC07";

// Step 0.9b: kartu inline 1-lapis Physical Strain and Neural Recovery —
// kanvas kuadran SVG 2×2 dengan lintasan 7 hari. TANPA modal, TANPA
// klik-tembus, TANPA tombol CTA: seluruh isi (header, bar metadata,
// kanvas, AI PRESCRIPTION) tampil langsung di kartu.
export function PhysicalStrainNeuralRecoveryCard({ block }: { block: PhysicalStrain }) {
  const view = strainCardView(block);
  if (!view) return null;
  const [qTl, qTr, qBl, qBr] = view.quadrants;
  const cornerLabel = (q: StrainQuadrant | undefined, x: number, yTop: number, anchor: "start" | "end") => {
    if (!q) return null;
    const words = q.label.split(" ");
    const first = words.length > 1 ? words.slice(0, -1).join(" ") : q.label;
    const second = words.length > 1 ? words[words.length - 1] : null;
    return (
      <text x={x} y={yTop} textAnchor={anchor} fontSize={4.6} fontWeight={600} fill={q.color} aria-hidden>
        <tspan x={x} dy={0}>{first}</tspan>
        {second ? <tspan x={x} dy={5.2}>{second}</tspan> : null}
      </text>
    );
  };
  return (
    <section className="col-span-1 flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)] sm:col-span-2" aria-label="At a Glance — Physical Strain and Neural Recovery">
      <h3 className="flex flex-wrap items-center gap-2 text-compact font-semibold text-[var(--text)]">
        Physical Strain and Neural Recovery
        <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-micro font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">Lintasan 7 hari</span>
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Seberapa berat beban fisikmu dibanding pemulihan tubuhmu, hari demi hari. Beban latihan membandingkan 7 hari terakhir dengan 4 minggu sebelumnya — di bawah 1 berarti lebih ringan dari biasanya.
      </p>
      {view.metaLeft || view.metaRight ? (
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
          <span className="text-[var(--dim)]">{view.metaLeft}</span>
          <span className="font-medium text-[var(--text)]">{view.metaRight}</span>
        </div>
      ) : null}
      {view.cakupanTeks ? (
        <p className="mt-1 text-2xs text-[var(--dim)]">{view.cakupanTeks}</p>
      ) : null}
      {view.hariParsialKronis ? (
        <p className="mt-1 text-2xs text-[var(--dim)]">{view.hariParsialKronis}</p>
      ) : null}
      <div className="mt-2 flex items-stretch gap-1.5">
        <div className="flex items-center" aria-hidden>
          <span className="text-micro font-medium whitespace-nowrap text-[var(--dim)]" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
            Pemulihan tubuh (Rendah ↓ • Tinggi ↑)
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <svg viewBox="0 0 100 100" className="h-[220px] w-full sm:h-[240px]" role="img" aria-label={`Kanvas kuadran lintasan 7 hari${view.metaRight ? `: ${view.metaRight}` : ""}`}>
            <rect x={0} y={0} width={49} height={49} rx={3} fill={qTl?.bg} />
            <rect x={51} y={0} width={49} height={49} rx={3} fill={qTr?.bg} />
            <rect x={0} y={51} width={49} height={49} rx={3} fill={qBl?.bg} />
            <rect x={51} y={51} width={49} height={49} rx={3} fill={qBr?.bg} />
            {cornerLabel(qTl, 3, 8, "start")}
            {cornerLabel(qTr, 97, 8, "end")}
            {cornerLabel(qBl, 3, 88.5, "start")}
            {cornerLabel(qBr, 97, 88.5, "end")}
            {view.points.length > 1 ? (
              <polyline points={view.polyline} fill="none" stroke="var(--dim)" strokeWidth={0.7} strokeDasharray="3 3" opacity={0.75} />
            ) : null}
            {view.points.map((p) => (
              <g key={p.date}>
                {p.isToday ? (
                  <circle cx={p.cx} cy={p.cy} r={7} fill="none" stroke={p.color} strokeWidth={1} opacity={0.55} aria-hidden />
                ) : null}
                <circle cx={p.cx} cy={p.cy} r={p.r} fill={p.color} opacity={p.opacity} stroke="var(--surface)" strokeWidth={0.6} />
                <text
                  x={p.cx}
                  y={p.cy + p.labelDy}
                  textAnchor="middle"
                  fontSize={p.isToday ? 5 : 4.2}
                  fontWeight={p.isToday ? 600 : 400}
                  fill="var(--text)"
                  opacity={p.isToday ? 1 : 0.65}
                  className="tabular-nums"
                  style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 2.2, strokeLinejoin: "round" }}
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
          <p className="mt-1 text-center text-micro font-medium text-[var(--dim)]">Beban fisik (Rendah → Tinggi)</p>
        </div>
      </div>
      <p className="mt-2.5 text-2xs leading-relaxed text-[var(--dim)]">
        <span className="font-semibold text-[var(--text)]">Arti status di peta: </span>
        {view.quadrants.map((q, i) => (
          <span key={q.id}>
            {i > 0 ? " · " : ""}
            <span className="font-semibold" style={{ color: q.color }}>{q.label}</span>{" "}
            {STRAIN_QUADRANT_GLOSS[q.id] ?? ""}
          </span>
        ))}
      </p>
      {view.aiPrescription ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5">
          <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Saran untukmu</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiPrescription) ?? view.aiPrescription}</p>
        </div>
      ) : null}
    </section>
  );
}

// Warna latar sel peta beban (Gelombang 3): ringan hijau, sedang
// kuning, berat merah; tidak_diketahui & kemungkinan_tidak_dipakai
// abu-abu netral (yang kedua bertepi putus-putus dari gaya sel);
// excluded abu bergaris pola lama hari latihan; future transparan.
export const AMBIENT_CELL_BG: Record<AmbientStatus, string> = {
  ringan: "rgba(101,163,13,0.55)",
  sedang: "rgba(217,119,6,0.55)",
  berat: "rgba(225,29,72,0.55)",
  tidak_diketahui: "rgba(100,116,139,0.35)",
  kemungkinan_tidak_dipakai: "rgba(100,116,139,0.25)",
  excluded: "rgba(100,116,139,0.5)",
  future: "transparent",
};

// ---------- Gelombang 3: kartu "Beban di luar olahraga" ----------
// Menggantikan TOTAL kartu Ambient Strain cara lama (SPEC_UI_
// GELOMBANG3): judul persis "Beban di luar olahraga", mode ringkas
// memakai ringkasanTarget pipeline apa adanya (statusLabel menonjol,
// teksCakupan persis, baris dugaan hanya bila > 0, catatan kalibrasi
// kecil persis); grid 7 hari x 3 blok + blok Malam pola pakai HANYA di
// dalam expander. UI tidak menghitung ulang apa pun; angka penurunan
// baterai tidak pernah tampil di kartu ini.
export function BebanLuarOlahragaCard({ block }: { block: AmbientStrain }) {
  const [open, setOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const view = ambientCardView(block);
  if (!view) return null;
  const activeKey = selectedKey ?? view.defaultKey;
  const activeVM = view.cellsInOrder.find((c) => c.key === activeKey) ?? view.cellsInOrder.find((c) => c.key === view.defaultKey) ?? null;
  const detail = ambientCellDetail(activeVM?.cell ?? null);
  return (
    <section className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label="Beban di luar olahraga">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-compact font-semibold text-[var(--text)]">{view.judul}</h3>
        {/* D130-G: chip tanggal = tanggal yang DINILAI
            (ringkasanTarget.date), bukan tanggal run/target. */}
        {view.tanggalJudul ? <span className="shrink-0 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-2xs font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">{fmtTanggalId(view.tanggalJudul)}</span> : null}
      </div>
      {view.statusLabel ? (
        <p className="mt-2 font-display text-2xl leading-tight font-semibold" style={{ color: view.statusColor ?? "var(--text)" }}>{view.statusLabel}</p>
      ) : null}
      {view.bebanTeks ? (
        <p className="mt-0.5 text-sm text-[var(--dim)]">Nilai beban <strong className="font-semibold text-[var(--text)]">{view.bebanTeks}</strong> — dibandingkan dengan kebiasaanmu sendiri pada bagian hari yang sama</p>
      ) : null}
      {view.teksCakupan ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{view.teksCakupan}</p>
      ) : null}
      {/* D130-G: catatan pergeseran tanggal dinilai — kata per kata
          dari pipeline, teks kecil sekunder di bawah ringkasan. */}
      {view.catatanTarget ? (
        <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{view.catatanTarget}</p>
      ) : null}
      {view.catatanTerbit ? (
        <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{view.catatanTerbit}</p>
      ) : null}
      {view.dugaanTeks ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--amber)]">{view.dugaanTeks}</p>
      ) : null}
      {view.kalibrasiCatatan ? (
        <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{view.kalibrasiCatatan}</p>
      ) : null}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`Beban di luar olahraga — ${open ? "tutup" : "buka"} rincian mingguan`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="mt-3 flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="text-sm font-semibold text-[var(--text)]">Lihat rincian mingguan</span>
        <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </div>
      {open ? (
        <div className="mt-3">
          {detail ? (
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs" aria-live="polite">
              <span className="font-semibold text-[var(--text)]">{detail.judul}</span>
              {detail.statusLabel ? <span className="font-semibold" style={{ color: activeVM?.statusColor ?? "var(--dim)" }}>{detail.statusLabel}</span> : null}
            </div>
          ) : null}
          <div className="space-y-1" role="group" aria-label="Peta beban mingguan 7 hari kali 3 bagian hari">
            <div className="grid items-end gap-1" style={{ gridTemplateColumns: "2.4rem repeat(7, minmax(0, 1fr))" }}>
              <span aria-hidden />
              {view.columns.map((c) => (
                // D130-G: kepala kolom = label hari + angka tanggal;
                // kolom tanggal dinilai berpenanda aksen sama kuatnya
                // dengan penanda sel terpilih (garis bawah aksen +
                // warna aksen + bobot semibold).
                <span
                  key={c.date}
                  className={`flex flex-col items-center text-center text-2xs leading-tight font-semibold ${c.dinilai ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
                  style={c.dinilai ? { boxShadow: "inset 0 -2px 0 var(--accent)" } : undefined}
                  aria-label={c.dinilai ? `${c.weekdayLabel} tanggal ${c.tanggalAngka} — tanggal yang dinilai` : undefined}
                >
                  <span>{c.weekdayLabel}</span>
                  <span className="tabular-nums">{c.tanggalAngka}</span>
                </span>
              ))}
            </div>
            {view.rows.map((row) => (
              <div key={row.blockId} className="grid items-center gap-1" style={{ gridTemplateColumns: "2.4rem repeat(7, minmax(0, 1fr))" }}>
                <span className="text-2xs font-semibold text-[var(--dim)]">{row.blockLabel}</span>
                {row.cells.map((vm) => {
                  const isActive = vm.key === activeKey;
                  const cellStyle: React.CSSProperties = {
                    backgroundColor: AMBIENT_CELL_BG[vm.status],
                    opacity: vm.status === "future" ? 0.45 : 1,
                    border: vm.putusPutus ? "1.5px dashed var(--dim)" : vm.status === "future" ? "1px solid var(--border)" : undefined,
                    backgroundImage: vm.status === "excluded"
                      ? "repeating-linear-gradient(45deg, rgba(255,255,255,0.16) 0 4px, transparent 4px 9px)"
                      : undefined,
                    boxShadow: isActive ? `0 0 0 2px var(--surface), 0 0 0 4px ${vm.statusColor}` : undefined,
                  };
                  const label = `${vm.cell.weekdayLabel} ${vm.cell.blockLabel} (${vm.cell.range}): ${vm.statusLabel}`;
                  return vm.interactive ? (
                    <button
                      key={vm.key}
                      type="button"
                      onClick={() => setSelectedKey(vm.key)}
                      aria-pressed={isActive}
                      aria-label={label}
                      className="h-9 min-h-9 rounded-md transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      style={cellStyle}
                    />
                  ) : (
                    <div key={vm.key} className="h-9 rounded-md" style={cellStyle} aria-hidden />
                  );
                })}
              </div>
            ))}
          </div>
          {detail ? (
            <div className="mt-2.5 text-xs leading-relaxed text-[var(--text)]">
              {detail.pesanKhusus ? (
                <p className="font-medium">{detail.pesanKhusus}</p>
              ) : (
                <>
                  {detail.bebanTeks ? <p>Nilai beban <strong>{detail.bebanTeks}</strong></p> : null}
                  {detail.cakupanTeks ? <p className="mt-0.5 text-[var(--dim)]">{detail.cakupanTeks}</p> : null}
                </>
              )}
              {detail.dugaanTeks ? <p className="mt-0.5 text-[var(--amber)]">{detail.dugaanTeks}</p> : null}
              {detail.catatanTerbit ? <p className="mt-0.5 text-[var(--dim)]">{detail.catatanTerbit}</p> : null}
            </div>
          ) : null}
          {view.malamTeks ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-compact font-semibold text-[var(--text)]">{view.malamJudul}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{view.malamTeks}</p>
              {view.malamDugaanTeks ? (
                <p className="mt-1 text-xs leading-relaxed text-[var(--amber)]">{view.malamDugaanTeks}</p>
              ) : null}
            </div>
          ) : null}
          {view.aiInsight ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Penjelasan untukmu</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiInsight) ?? view.aiInsight}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

// Step v1.0: kartu inline expandable Aktivitas Olahraga (7 hari
// terakhir) — lebar penuh di dasar grid At a Glance. Terlipat secara
// default; footer AI INSIGHT selalu tampil; panel sesi terbuka DI DALAM
// kartu di atas footer. Tanpa emoji (ikon garis tipis Lucide).
export const SPORT_ZONE_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#fb923c", "#fb7185"];

export function sportIcon(sportKey: string | null | undefined): React.ReactNode {
  const props = { size: 16, strokeWidth: 1.5 } as const;
  switch (sportKey) {
    case "lari": return <Footprints {...props} />;
    case "raket_padel": return <CircleDot {...props} />;
    case "bersepeda": return <Bike {...props} />;
    case "renang": return <Waves {...props} />;
    case "kekuatan": return <Dumbbell {...props} />;
    default: return <Activity {...props} />;
  }
}

export function SportsSummary7dCard({ block }: { block: SportsSummary }) {
  const [open, setOpen] = useState(false);
  const view = sportsSummaryCardView(block);
  if (!view) return null;
  return (
    <section className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label="Aktivitas Olahraga 7 hari terakhir">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`Aktivitas Olahraga 7 hari terakhir — ${open ? "tutup" : "buka"} daftar sesi`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-compact font-semibold text-[var(--text)]">
            <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--accent)]"><Activity size={16} strokeWidth={1.5} /></span>
            Aktivitas Olahraga
            <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-micro font-semibold text-[var(--dim)] ring-1 ring-[var(--border)]">7 Hari Terakhir</span>
          </h3>
          <ChevronDown size={16} strokeWidth={1.5} className={`shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </div>
        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm tabular-nums">
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalSessions}</strong> <span className="text-xs text-[var(--dim)]">sesi</span></span>
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalDurationTeks}</strong> <span className="text-xs text-[var(--dim)]">total durasi</span></span>
          <span className="text-[var(--text)]"><strong className="font-display text-xl font-semibold">{view.totalDistanceTeks}</strong> <span className="text-xs text-[var(--dim)]">total jarak</span></span>
        </div>
        {view.chips.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {view.chips.map((c, i) => (
              <span key={`${c.sportKey}-${i}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-medium text-[var(--text)] ring-1 ring-[var(--border)]">
                {c.summary ? null : <span aria-hidden className="inline-flex h-[18px] w-[18px] items-center justify-center text-[var(--accent)]">{sportIcon(c.sportKey)}</span>}
                {c.text}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {open ? (
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {view.activities.map((a) => (
            <article key={a.id} className="rounded-lg bg-[var(--surface2)] p-3 ring-1 ring-[var(--border)]">
              <div className="flex items-start justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[var(--accent)]">{sportIcon(a.sportKey)}</span>
                  <span className="truncate">{a.title}</span>
                </p>
                <span className="shrink-0 text-2xs text-[var(--dim)] tabular-nums">{a.dateLabel}</span>
              </div>
              <p className="mt-0.5 text-2xs text-[var(--dim)] tabular-nums">{a.timeRange} · {a.durationTeks}</p>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--text)] tabular-nums">
                {a.distanceTeks ? <span>Jarak <strong>{a.distanceTeks}</strong></span> : null}
                {a.avgPace ? <span>Pace <strong>{a.avgPace}</strong></span> : null}
                {a.avgHr != null ? <span>Detak rata-rata <strong>{a.avgHr}</strong></span> : null}
                {a.maxHr != null ? <span>Detak maks <strong>{a.maxHr}</strong></span> : null}
              </div>
              {a.zoneWidths ? (
                <div className="mt-2">
                  <div className="flex h-2 w-full overflow-hidden rounded-full" role="img" aria-label={`Pembagian zona detak jantung (zona 1 paling ringan, zona 5 paling berat): ${a.zoneWidths.map((w, i) => `Zona ${i + 1} ${Math.round(w)}%`).join(", ")}`}>
                    {a.zoneWidths.map((w, i) => (
                      <div key={i} style={{ width: `${w}%`, backgroundColor: SPORT_ZONE_COLORS[i] ?? "#94a3b8" }} />
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-micro font-medium text-[var(--dim)]">
                    <span>Zona 1</span><span>Zona 2</span><span>Zona 3</span><span>Zona 4</span><span>Zona 5</span>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
      {view.aiInsight ? (
        <div className="mt-3 border-t border-[var(--border)] pt-2.5">
          <p className="text-micro font-semibold tracking-wider text-[var(--dim)] uppercase">Penjelasan untukmu</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{bahasaAwamTeks(view.aiInsight) ?? view.aiInsight}</p>
        </div>
      ) : null}
    </section>
  );
}
