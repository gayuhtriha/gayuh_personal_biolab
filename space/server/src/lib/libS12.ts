// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 12 dari 27; perilaku identik, hanya struktur berkas.







import type { PhysicalStrain, StrainDay } from "./libS04";
import type { AmbientCell, AmbientStatus, AmbientStrain, HealthRecords } from "./libS10";
import { STRAIN_LABEL_DY_ABOVE, STRAIN_LABEL_DY_BELOW, STRAIN_QUADRANTS, STRAIN_R_HIST, STRAIN_R_TODAY, fmtAcwrId, fmtDesimal1Id, fmtTanggalId, fmtTanggalSingkatId, strainCakupanTeks, strainLabelBelow, strainQuadrantColor } from "./libS11";
import type { AiGuardrails, MonthlyAggregate, StrainCardVM, StrainPointVM } from "./libS11";
import { round1 } from "./libS24";

export function strainCardView(block: PhysicalStrain | null | undefined): StrainCardVM | null {
  if (!block) return null;
  const today = block.today ?? null;
  // HANYA hari valid yang diplot (1..7 titik) — hari invalid (valid =
  // false) tidak pernah digambar, dan tidak ada titik (0,0) rekaan.
  const validDays = (block.days ?? []).filter(
    (d): d is StrainDay & { x: number; y: number } => d.valid === true && d.x != null && d.y != null && Number.isFinite(d.x) && Number.isFinite(d.y),
  );
  let plotted: (StrainDay & { x: number; y: number })[] = validDays;
  if (today && today.x != null && today.y != null && !validDays.some((d) => d.date === today.date)) {
    plotted = [...validDays, { date: today.date, x: today.x, y: today.y, quadrant: today.quadrant, quadrantLabel: today.quadrantLabel, valid: true }];
  }
  const historical = plotted.filter((d) => d.date !== today?.date);
  const points: StrainPointVM[] = plotted.map((d) => {
    const isToday = today != null && d.date === today.date;
    const hi = historical.indexOf(d);
    const opacity = isToday
      ? 1
      : historical.length <= 1
        ? 0.75
        : 0.3 + (0.45 * hi) / (historical.length - 1);
    const below = strainLabelBelow(d.x, d.y);
    return {
      date: d.date,
      cx: d.x * 100,
      cy: (1 - d.y) * 100,
      r: isToday ? STRAIN_R_TODAY : STRAIN_R_HIST,
      opacity,
      isToday,
      color: strainQuadrantColor(d.quadrant, d.quadrantLabel),
      label: isToday ? fmtTanggalSingkatId(d.date) : String(Number(d.date.slice(8, 10))),
      labelBelow: below,
      labelDy: below ? STRAIN_LABEL_DY_BELOW : STRAIN_LABEL_DY_ABOVE,
    };
  });
  return {
    quadrants: STRAIN_QUADRANTS,
    points,
    polyline: points.map((p) => `${p.cx},${p.cy}`).join(" "),
    metaLeft: today ? `${fmtTanggalId(today.date)} (Today)` : null,
    metaRight: today
      // R3 Gelombang 2 (keputusan user 2026-12-02): segmen "Sleep Debt
      // {x}h" DIHAPUS dari metadata strain — baris hanya menyisakan
      // kuadran + Beban latihan (bahasa awam untuk ACWR, mandat user
      // 2026-12-02). Satu-satunya angka hutang tidur di dashboard
      // adalah saldo peluruhan F03 di kartu "Tidur — Keteraturan &
      // Hutang". Field sleepDebtHours tetap ada di payload, tidak
      // ditampilkan di sini.
      // Gelombang 4 butir 3: acwr null -> tampilkan acwrLabel
      // ("belum cukup data") sebagai teks — BUKAN angka 1,0 dan
      // BUKAN zona "seimbang" (kontrak AG21 hanya berlaku saat
      // acwr ada).
      ? (today.acwr ?? block.acwr) != null
        ? `${today.quadrantLabel ?? "—"} • Beban latihan ${fmtAcwrId(today.acwr ?? block.acwr)}`
        : `${today.quadrantLabel ?? "—"} • ${block.acwrLabel ?? "belum cukup data"}`
      : null,
    aiPrescription: block.aiPrescription ?? null,
    cakupanTeks: strainCakupanTeks(block),
    hariParsialKronis: block.info?.hariParsialKronis ?? null,
  };
}

// Beban di luar olahraga (Gelombang 3, SPEC_UI_GELOMBANG3): kartu
// ramping dari blok ambientStrain cara-baru-1. UI TIDAK menghitung
// ulang apa pun — semua angka & teks berasal dari blok pipeline.
// Warna selalu berarti DIBANDING KEBIASAAN SENDIRI pada bagian hari
// yang sama; waktu tak teramati = tidak diketahui (abu-abu jujur,
// tanpa warna beban). Blok malam BUKAN baris grid dan TANPA warna
// beban. Salinan identik di klien; dibuktikan tes AG22.
export const AMBIENT_STATUS_META: Record<AmbientStatus, { label: string; color: string }> = {
  ringan: { label: "Ringan", color: "#65a30d" },
  sedang: { label: "Sedang", color: "#d97706" },
  berat: { label: "Berat", color: "#e11d48" },
  tidak_diketahui: { label: "Tidak diketahui", color: "#64748b" },
  kemungkinan_tidak_dipakai: { label: "Kemungkinan tidak dipakai", color: "#64748b" },
  excluded: { label: "Hari latihan", color: "#64748b" },
  future: { label: "Belum terjadi", color: "#64748b" },
};

export function ambientStatusMeta(status: AmbientStatus): { label: string; color: string } {
  return AMBIENT_STATUS_META[status] ?? AMBIENT_STATUS_META.tidak_diketahui;
}

export function ambientCellKey(c: { date: string; block: string }): string {
  return `${c.date}|${c.block}`;
}

export function ambientCellOf(block: AmbientStrain | null | undefined, weekday: number, blockId: string): AmbientCell | null {
  return block?.cells.find((c) => c.weekday === weekday && c.block === blockId) ?? null;
}

// Seleksi sel bawaan (D130-G, brief perbaikan Space audit total
// 2026-12-03): mengikuti jangkar pipeline PERSIS — dilarang logika
// seleksi lokal (sel terberat / sel berwarna pertama / sel hari ini).
// (1) defaultCell.date hadir (kontrak baru): sel pada date+block itu
// persis. (2) defaultCell tanpa date (snapshot lama): padankan
// {weekday, block} HANYA di dalam minggu blok ini, utamakan tanggal
// dinilai (ringkasanTarget.date) bila weekday-nya cocok. (3)
// defaultCell null: sel pertama pada ringkasanTarget.date. Sisa
// jalan terakhir (blok tanpa jangkar sama sekali) mempertahankan
// perilaku lama: sel non-future pertama.
export function ambientDefaultCell(block: AmbientStrain | null | undefined): AmbientCell | null {
  if (!block) return null;
  const dc = block.defaultCell;
  const ringDate = block.ringkasanTarget?.date ?? null;
  if (dc) {
    if (dc.date) {
      const cell = block.cells.find((c) => c.date === dc.date && c.block === dc.block) ?? null;
      if (cell) return cell;
    } else {
      const kandidat = block.cells.filter((c) => c.weekday === dc.weekday && c.block === dc.block);
      const cell = (ringDate ? kandidat.find((c) => c.date === ringDate) : undefined) ?? ambientCellOf(block, dc.weekday, dc.block);
      if (cell && cell.status !== "future") return cell;
    }
  } else if (ringDate) {
    const cell = block.cells.find((c) => c.date === ringDate) ?? null;
    if (cell) return cell;
  }
  return block.cells.find((c) => c.status !== "future") ?? null;
}

// Format durasi Indonesia dari menit: 182 -> "3 jam 2 menit";
// 45 -> "45 menit"; 120 -> "2 jam".
export function fmtDurasiMenitPanjangId(menit: number | null | undefined): string {
  if (menit == null || !Number.isFinite(menit)) return "—";
  const m = Math.round(menit);
  const j = Math.floor(m / 60);
  const sisa = m % 60;
  if (j > 0 && sisa > 0) return `${j} jam ${sisa} menit`;
  if (j > 0) return `${j} jam`;
  return `${sisa} menit`;
}

// Total menit satu bagian hari dari rentangnya ("06:00–11:00" -> 300).
// Dipakai HANYA untuk baris cakupan detail sel ("dari {total} menit
// bagian ini") — total dihitung dari rentang blok terbit, bukan dari
// data mentah.
export function ambientBlockTotalMenit(range: string | null | undefined): number | null {
  if (!range) return null;
  const m = range.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const a = Number(m[1]) * 60 + Number(m[2]);
  const b = Number(m[3]) * 60 + Number(m[4]);
  return b > a ? b - a : null;
}

export interface AmbientCellVM {
  key: string;
  date: string;
  weekday: number;
  weekdayLabel: string;
  block: string;
  blockLabel: string;
  range: string;
  status: AmbientStatus;
  statusLabel: string;
  statusColor: string;
  putusPutus: boolean;
  interactive: boolean;
  cell: AmbientCell;
}

export interface AmbientDetailVM {
  judul: string;
  statusLabel: string | null;
  bebanTeks: string | null;
  cakupanTeks: string | null;
  dugaanTeks: string | null;
  pesanKhusus: string | null;
  // D127-G: catatan "belum terbit" sel hari berjalan (null bila
  // field absen/kosong — hari lampau tidak berubah tampilannya).
  catatanTerbit: string | null;
}

export interface AmbientCardVM {
  judul: string;
  target: string | null;
  // D130-G: tanggal judul kartu = ringkasanTarget.date (tanggal
  // yang DINILAI), bukan tanggal run/target; fallback target blok
  // untuk snapshot tanpa ringkasan.
  tanggalJudul: string | null;
  statusLabel: string | null;
  status: string | null;
  statusColor: string | null;
  bebanTeks: string | null;
  teksCakupan: string | null;
  // D127-G: catatan "belum terbit" ringkasan hari berjalan (null
  // bila field absen/kosong).
  catatanTerbit: string | null;
  // D130-G: catatan pergeseran tanggal dinilai, kata per kata dari
  // pipeline (null bila field absen/kosong — tanpa parafrase).
  catatanTarget: string | null;
  dugaanTeks: string | null;
  kalibrasiCatatan: string | null;
  // D130-G: kepala kolom memuat tanggal per kolom (tanggalAngka =
  // angka tanggal, mis. "2") + penanda kolom tanggal dinilai.
  columns: { date: string; weekdayLabel: string; tanggalAngka: string; dinilai: boolean }[];
  rows: { blockId: string; blockLabel: string; range: string; cells: AmbientCellVM[] }[];
  cellsInOrder: AmbientCellVM[];
  defaultKey: string | null;
  malamJudul: string;
  malamTeks: string | null;
  malamDugaanTeks: string | null;
  aiInsight: string | null;
}

export function ambientCellVM(cell: AmbientCell): AmbientCellVM {
  const meta = ambientStatusMeta(cell.status);
  return {
    key: ambientCellKey(cell),
    date: cell.date,
    weekday: cell.weekday,
    weekdayLabel: cell.weekdayLabel,
    block: cell.block,
    blockLabel: cell.blockLabel,
    range: cell.range,
    status: cell.status,
    statusLabel: cell.statusLabel ?? meta.label,
    statusColor: meta.color,
    putusPutus: cell.status === "kemungkinan_tidak_dipakai",
    interactive: cell.status !== "future",
    cell,
  };
}

// Detail sel terpilih (SPEC Gelombang 3 Bagian 3): statusLabel + beban
// 1 desimal format Indonesia + baris cakupan dari menit-menitnya +
// baris dugaan bila ada. Sel tidak_diketahui & kemungkinan_tidak_dipakai
// menampilkan teks persis tanpa angka beban.
export function ambientCellDetail(cell: AmbientCell | null | undefined): AmbientDetailVM | null {
  if (!cell) return null;
  // D130-G: judul rincian menyebut TANGGAL LENGKAP sel terpilih
  // (mis. "Sel, 1 Des 2026 • Siang (11:00–14:00)") — bukan hanya
  // nama hari — supaya hari milik angka yang dibaca tidak ambigu.
  const judul = `${cell.weekdayLabel}, ${fmtTanggalId(cell.date)} • ${cell.blockLabel} (${cell.range})`;
  // D127-G: catatan terbit hanya diteruskan bila ada & tidak kosong.
  const catatanTerbit = cell.catatanTerbit && cell.catatanTerbit.trim() ? cell.catatanTerbit : null;
  if (cell.status === "tidak_diketahui") {
    return { judul, statusLabel: null, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: "Belum cukup teramati untuk dinilai.", catatanTerbit };
  }
  if (cell.status === "kemungkinan_tidak_dipakai") {
    return { judul, statusLabel: null, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: "Kemungkinan jam tidak dipakai pada bagian ini.", catatanTerbit };
  }
  if (cell.status === "future" || cell.status === "excluded") {
    return { judul, statusLabel: cell.statusLabel ?? ambientStatusMeta(cell.status).label, bebanTeks: null, cakupanTeks: null, dugaanTeks: null, pesanKhusus: null, catatanTerbit };
  }
  const total = ambientBlockTotalMenit(cell.range);
  const cakupanTeks = cell.menitTeramati != null
    ? `Teramati ${Math.round(cell.menitTeramati)} menit dari ${total ?? "—"} menit bagian ini; ${cell.menitTidakDiketahui != null ? Math.round(cell.menitTidakDiketahui) : "—"} menit tidak diketahui.`
    : null;
  const dugaanTeks = (cell.menitDugaanAktivitas ?? 0) > 0
    ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(cell.menitDugaanAktivitas)} — tidak ikut dinilai sebagai beban biasa.`
    : null;
  return {
    judul,
    statusLabel: cell.statusLabel ?? ambientStatusMeta(cell.status).label,
    bebanTeks: cell.beban != null ? fmtDesimal1Id(cell.beban) : null,
    cakupanTeks,
    dugaanTeks,
    pesanKhusus: null,
    catatanTerbit,
  };
}

export function ambientCardView(block: AmbientStrain | null | undefined): AmbientCardVM | null {
  if (!block) return null;
  const blockDefs = block.blocks.length
    ? block.blocks
    : [
        { id: "pagi", label: "Pagi", range: "06:00–11:00" },
        { id: "siang", label: "Siang", range: "11:00–14:00" },
        { id: "sore", label: "Sore", range: "14:00–17:30" },
      ];
  const firstBlockId = blockDefs[0]?.id ?? "pagi";
  const ring = block.ringkasanTarget ?? null;
  const tanggalDinilai = ring?.date ?? null;
  const columns = block.cells
    .filter((c) => c.block === firstBlockId)
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((c) => ({
      date: c.date,
      weekdayLabel: c.weekdayLabel,
      tanggalAngka: String(Number(c.date.slice(8, 10))),
      dinilai: tanggalDinilai != null && c.date === tanggalDinilai,
    }));
  const rows = blockDefs.map((b) => ({
    blockId: b.id,
    blockLabel: b.label,
    range: b.range,
    cells: columns
      .map((col) => block.cells.find((c) => c.date === col.date && c.block === b.id) ?? null)
      .filter((c): c is AmbientCell => c != null)
      .map(ambientCellVM),
  }));
  const def = ambientDefaultCell(block);
  const malam = block.malam ?? null;
  return {
    judul: "Beban di luar olahraga",
    target: block.target ?? null,
    tanggalJudul: tanggalDinilai ?? block.target ?? null,
    statusLabel: ring?.statusLabel ?? null,
    status: ring?.status ?? null,
    statusColor: ring?.status ? ambientStatusMeta(ring.status as AmbientStatus).color : null,
    bebanTeks: ring?.beban != null ? fmtDesimal1Id(ring.beban) : null,
    teksCakupan: ring?.teksCakupan ?? null,
    catatanTerbit: ring?.catatanTerbit && ring.catatanTerbit.trim() ? ring.catatanTerbit : null,
    catatanTarget: ring?.catatanTarget && ring.catatanTarget.trim() ? ring.catatanTarget : null,
    dugaanTeks: (ring?.menitDugaanAktivitas ?? 0) > 0
      ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(ring?.menitDugaanAktivitas)} — tidak ikut dinilai sebagai beban biasa.`
      : null,
    kalibrasiCatatan: block.kalibrasi?.catatan ?? null,
    columns,
    rows,
    cellsInOrder: rows.flatMap((r) => r.cells),
    defaultKey: def ? ambientCellKey(def) : null,
    malamJudul: "Malam (17:30–22:30) — pola pakai",
    malamTeks: malam?.teks ?? null,
    malamDugaanTeks: (malam?.menitDugaanAktivitas ?? 0) > 0
      ? `Ada dugaan aktivitas yang tidak tercatat selama ${fmtDurasiMenitPanjangId(malam?.menitDugaanAktivitas)} pada malam ini.`
      : null,
    aiInsight: block.aiInsight ?? null,
  };
}

// Konteks AI untuk Beban di luar olahraga (Gelombang 3): aiInsight
// pipeline sudah berbunyi dengan nama & makna baru; router membacanya
// apa adanya. Null bila blok belum tersimpan.
export function buildAiAmbientStrainContext(a: AmbientStrain | null): string | null {
  if (!a) return null;
  if (a.cells.length === 0 && !a.aiInsight) return null;
  const lines: string[] = [`BEBAN DI LUAR OLAHRAGA (minggu berjalan mulai ${a.weekStart ?? "—"}; penilaian beban harian di luar olahraga dari menit yang teramati saja, dibandingkan kebiasaan pengguna sendiri pada bagian hari yang sama; waktu tak teramati berstatus tidak diketahui dan tidak dinilai):`];
  const ring = a.ringkasanTarget;
  if (ring?.statusLabel) {
    lines.push(`- Hari target ${ring.date ?? a.target ?? ""}: ${ring.statusLabel}${ring.teksCakupan ? ` ${ring.teksCakupan}` : ""}`);
  }
  if (a.aiInsight) {
    lines.push(`Insight pipeline: ${a.aiInsight}`);
  }
  return lines.join("\n");
}

// ---------- Step 0.10 (B10): konteks AI 2-lapis + pagar statistik ----------
// Lapis 1 konteks AI kini juga memuat agregat bulanan RINGAN tingkat
// atas snapshot (monthlyAggregates v7: median + rentang per bulan) agar
// penilaian tren lintas bulan tetap ringkas walau data bertahun-tahun.
// Semua angka dari pipeline — Space hanya memformat baris konteks.
export function fmtRangeTeks(range: MonthlyAggregate["hrvRange"]): string | null {
  if (range == null) return null;
  if (typeof range === "string") return range;
  if (Array.isArray(range) && range.length >= 2 && range[0] != null && range[1] != null) {
    return `${range[0]}–${range[1]}`;
  }
  return null;
}

export function buildAiMonthlyAggregatesContext(block: MonthlyAggregate[] | null): string | null {
  if (!block || block.length === 0) return null;
  const lines: string[] = ["AGREGAT BULANAN RINGAN (monthlyAggregates — median & rentang per bulan kalender, dihitung pipeline dari seluruh history.db; pakai untuk penilaian tren lintas bulan, BUKAN data harian mentah):"];
  for (const m of block) {
    const parts: string[] = [`${m.month}: ${m.daysValid ?? "—"} hari valid`];
    if (m.hrvMedian != null) parts.push(`HRV median ${m.hrvMedian} ms${fmtRangeTeks(m.hrvRange) ? ` (rentang ${fmtRangeTeks(m.hrvRange)})` : ""}`);
    if (m.rhrMedian != null) parts.push(`RHR median ${m.rhrMedian} bpm${fmtRangeTeks(m.rhrRange) ? ` (rentang ${fmtRangeTeks(m.rhrRange)})` : ""}`);
    if (m.sleepMedian != null) parts.push(`tidur median ${round1(m.sleepMedian)} jam${fmtRangeTeks(m.sleepRange) ? ` (rentang ${fmtRangeTeks(m.sleepRange)})` : ""}`);
    if (m.stressMedian != null) parts.push(`stres median ${m.stressMedian}${fmtRangeTeks(m.stressRange) ? ` (rentang ${fmtRangeTeks(m.stressRange)})` : ""}`);
    if (m.respirasiTidurMedian != null) parts.push(`respirasi tidur median ${round1(m.respirasiTidurMedian)}/mnt`);
    if (m.totalJarakLariKm != null) parts.push(`jarak lari total ${round1(m.totalJarakLariKm)} km`);
    if (m.frekuensiOlahraga != null) parts.push(`olahraga ${m.frekuensiOlahraga}×`);
    if (m.jumlahEventJurnal != null) parts.push(`event jurnal ${m.jumlahEventJurnal}`);
    lines.push(`- ${parts.join(" · ")}`);
  }
  return lines.join("\n");
}

// Konteks rekam medis untuk AI: nilai TERBARU per parameter + daftar di
// luar rentang rujukan — angka PERSIS dari blok healthRecords tersimpan
// agar jawaban bisa mengutip nilai MCU/lab apa adanya. Null bila blok
// belum tersimpan atau kosong (keadaan kosong ditangani pagar di bawah).
export function buildAiHealthRecordsContext(hr: HealthRecords | null): string | null {
  if (!hr || hr.records.length === 0) return null;
  const lines: string[] = ["REKAM MEDIS (MCU/LAB) — nilai PERSIS dari rekam medis tersimpan pengguna (terbaru dulu); kutip angka ini apa adanya bila relevan, jangan mengubah atau membulatkannya menjadi angka lain:"];
  for (const r of hr.records.slice(0, 20)) {
    const nilai = r.nilaiAngka != null ? `${r.nilaiAngka}${r.satuan ? ` ${r.satuan}` : ""}` : (r.nilaiTeks ?? "—");
    const rujukan = r.rujukanMin != null || r.rujukanMaks != null
      ? ` (rujukan ${r.rujukanMin ?? "—"}–${r.rujukanMaks ?? "—"}${r.satuan ? ` ${r.satuan}` : ""})`
      : "";
    lines.push(`- ${r.tanggal} · ${r.parameter}: ${nilai}${rujukan} · flag ${r.flag ?? "—"}${r.kategori ? ` · ${r.kategori}` : ""}`);
  }
  if (hr.ringkasanLuarRujukan.length) {
    lines.push(`Di luar rentang rujukan: ${hr.ringkasanLuarRujukan.map((x) => `${x.parameter} ${x.nilaiAngka ?? "—"}${x.satuan ? ` ${x.satuan}` : ""} (${x.tanggal}, ${x.flag ?? "—"})`).join("; ")}.`);
  }
  return lines.join("\n");
}

// Kalimat larangan anti-halusinasi rekam medis — dirujuk juga oleh
// aturan sistem askAi; WAJIB ada di konteks selama healthRecords kosong.
export const AI_NO_LAB_INSTRUCTION = "REKAM MEDIS KOSONG: pengguna BELUM memasukkan hasil lab/MCU apa pun ke Space ini. DILARANG KERAS mengarang, menebak, atau menyebut angka hasil lab/MCU apa pun (kolesterol, gula darah, HbA1c, asam urat, fungsi hati/ginjal, dan sejenisnya) seolah-olah ada datanya. Bila pengguna menanyakan hasil lab/MCU-nya, nyatakan terus terang bahwa belum ada rekam medis tersimpan dan arahkan pengguna memasukkan hasil MCU atau menempel teks hasil lab lewat panel Catatan Medis di tab Jurnal terlebih dahulu.";

// Pagar statistik (aiGuardrails) sebagai instruksi eksplisit: aturan
// kecukupan sampel (insufficient_sample), tanggal sakit yang
// dikecualikan + catatan perancu, peringatan aktif pipeline, dan —
// selama rekam medis kosong — larangan mengarang angka lab. Angka
// ambang dibaca dari blok pipeline (fallback brief: 7 & 14).
export function buildAiGuardrailsContext(g: AiGuardrails | null, hr: HealthRecords | null): string | null {
  if (!g && !hr) return null;
  const minBanding = g?.aturan?.minHariPerbandingan ?? 7;
  const minKorelasi = g?.aturan?.minHariKorelasi ?? 14;
  const kosong = g?.healthRecordsKosong ?? (hr == null || hr.records.length === 0);
  const lines: string[] = ["PAGAR STATISTIK (aiGuardrails — aturan deterministik dari pipeline; WAJIB dipatuhi sebelum mengklaim pola apa pun):"];
  lines.push(`- Kecukupan sampel: perbandingan antar kelompok/perioda hanya boleh diklaim bermakna bila n ≥ ${minBanding} hari valid PER KELOMPOK; korelasi kontinu hanya bila n ≥ ${minKorelasi} data. Bila n di bawah ambang itu, nyatakan status "insufficient_sample" dan keterbatasan jumlah data secara jujur — jangan menyajikan perbandingan/korelasi sebagai temuan bermakna.`);
  const sakit = g?.tanggalSakitDikecualikan ?? [];
  if (sakit.length) {
    lines.push(`- Tanggal bertanda SAKIT yang DIKECUALIKAN dari perbandingan metrik: ${sakit.join(", ")}. Lonjakan RHR atau penurunan HRV pada tanggal-tanggal itu dijelaskan oleh kondisi sakit, BUKAN kegagalan program latihan — jangan menafsirkannya sebagai penurunan kebugaran.`);
  }
  const perancu = g?.catatanPerancu ?? [];
  if (perancu.length) {
    lines.push(`- Catatan variabel perancu (ikutkan sebagai konteks penjelas, bukan kesimpulan): ${perancu.map((c) => `${c.tanggal}: ${c.tipe}`).join("; ")}.`);
  }
  for (const p of g?.peringatanAktif ?? []) {
    lines.push(`- Peringatan aktif pipeline: ${p}`);
  }
  if (kosong) {
    lines.push(AI_NO_LAB_INSTRUCTION);
  } else {
    const n = g?.jumlahHealthRecords ?? hr?.records.length ?? 0;
    lines.push(`- Rekam medis tersedia (${n} catatan) pada seksi REKAM MEDIS di konteks ini — kutip nilai PERSISnya bila menjawab soal lab/MCU; jangan mengarang parameter yang tidak ada di daftar itu.`);
  }
  return lines.join("\n");
}

export const AI_PERSONA_PRINSIP_DEFAULT = "Berbicaralah seperti partner performa / pelatih pribadi yang cerdas, lugas, dan hangat — percakapan natural, bukan laporan birokratis dan bukan daftar larangan.";

export const AI_EKSPLORASI_PRINSIP_DEFAULT = "Padukan data biometrik pengguna dengan pengetahuan eksternal (literatur fisiologi olahraga, periodisasi lari/tenis, protokol pemulihan, nutrisi) kapan pun relevan tanpa menunggu diminta; bedakan natural mana angka dari data Garmin/MCU pengguna dan mana wawasan luar.";

export const AI_HARD_FLOOR_SENTENCE = "BATAS KERAS FAKTA (semua mode, tidak bisa ditawar): jangan pernah mengarang angka Garmin, MCU, atau lab — setiap angka harus berasal dari konteks yang diberikan; nilai lab/MCU yang tidak ada di konteks dinyatakan belum tercatat; rekam medis baru hanya lewat pratinjau + konfirmasi eksplisit di panel Catatan Medis, tidak pernah langsung dari chat.";

// Patch v0.10.2: aturan klinis TUNGGAL deep-path pada mode Default
// minimalis — larangan mengarang angka lab/MCU saat rekam medis kosong
// (bentuk ringkas AI_NO_LAB_INSTRUCTION untuk anggaran < 350 kata
// prompt sistem; kalimat panjangnya tetap dipakai konteks pagar lama).
export const AI_NO_LAB_RULE = "REKAM MEDIS KOSONG: dilarang mengarang angka lab/MCU apa pun; nyatakan belum tercatat dan arahkan pengguna menempel hasil lab atau mengisi MCU lewat panel Catatan Medis di tab Jurnal.";

// Patch v0.10.2: jendela riwayat percakapan yang dikirim bersama
// setiap permintaan chat = 20 pesan terakhir (10 pasang tanya-jawab).
export const CHAT_HISTORY_LIMIT = 20;

export function chatHistoryWindow<T>(history: readonly T[]): T[] {
  return history.slice(-CHAT_HISTORY_LIMIT);
}

// Penghitung kata prompt sistem (dibuktikan tes AG35: < 350 kata).
export function countWordsId(text: string): number {
  return text.split(/\s+/).filter((w) => w.length > 0).length;
}

// Daftar kata kunci topik medis/MCU CADANGAN — dipakai HANYA bila blok
// aiGuardrails.deepPathMedis.kataKunci dari pipeline belum tersimpan
// (keadaan snapshot produksi v7 saat ini). Deteksi deterministik:
// pencocokan substring huruf kecil atas pertanyaan.
export const MEDICAL_KEYWORDS_FALLBACK: readonly string[] = [
  "mcu", "medical check", "cek lab", "hasil lab", "laboratorium",
  "kolesterol", "ldl", "hdl", "trigliserida", "gula darah", "hba1c", "asam urat",
  "kreatinin", "ureum", "hemoglobin", "trombosit", "leukosit", "eritrosit",
  "sgot", "sgpt", "bilirubin", "tekanan darah", "fungsi ginjal", "fungsi hati",
  "tiroid", "tsh", "vitamin d", "feritin", "biomarker", "tes darah", "pemeriksaan darah",
  "rekam medis", "diagnosis", "diagnosa", "gejala", "obat", "dokter",
];

// Tuning generasi yang diinginkan kontrak v0.10.1 — temperatureExposed
// false karena ctx.inference.complete hanya menerima {system, schema,
// images, timeout_secs}; TIDAK ada temperature yang diteruskan ke
// runtime. Nilai suhu di sini dokumentasi kontrak (selaras blok
// modeUnhinged pipeline), BUKAN parameter aktif.
export const AI_CHAT_GENERATION_TUNING = {
  temperatureExposed: false,
  suhuNormal: 0.45,
  suhuUnhinged: 0.9,
} as const;

// Model pil toggle Unhinged (salinan identik di klien ChatPanel;
// dibuktikan tes AG32). Kelas PERSIS brief v0.10.1; ikon Lucide "Zap"
// (klien me-render <Zap className="h-3.5 w-3.5" strokeWidth={1.75} />);
// label & status TANPA emoji (kebijakan zero-emoji).
export const UNHINGED_PILL_LABEL = "Unhinged";

export const UNHINGED_STATUS_LABEL = "Mode Unhinged aktif — fun, bebas eksternal & tanpa batas";

export const UNHINGED_PILL_OFF_CLASS = "bg-slate-800/70 text-slate-400 border-slate-700/60";

export const UNHINGED_PILL_ON_CLASS = "bg-amber-500/15 text-amber-300 border-amber-500/40";

export interface UnhingedPillVM {
  label: string;
  icon: "Zap";
  iconClass: "h-3.5 w-3.5";
  iconStrokeWidth: 1.75;
  className: string;
  ariaPressed: boolean;
  statusLabel: string | null;
}

export function unhingedPillModel(on: boolean): UnhingedPillVM {
  return {
    label: UNHINGED_PILL_LABEL,
    icon: "Zap",
    iconClass: "h-3.5 w-3.5",
    iconStrokeWidth: 1.75,
    className: on ? UNHINGED_PILL_ON_CLASS : UNHINGED_PILL_OFF_CLASS,
    ariaPressed: on,
    statusLabel: on ? UNHINGED_STATUS_LABEL : null,
  };
}
