// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 7 dari 38; perilaku identik, hanya struktur berkas.
import { ambientBlockTotalMenit, ambientCellKey, ambientDefaultCell, ambientStatusMeta, fmtDurasiMenitPanjangId, fmtTanggalId } from "./libC06";
import type { AmbientCell, AmbientStatus, AmbientStrain, SportsSummary } from "./libC06";
import { fmtDes1Id } from "../components/libC12";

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
    bebanTeks: cell.beban != null ? fmtDes1Id(cell.beban) : null,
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
    bebanTeks: ring?.beban != null ? fmtDes1Id(ring.beban) : null,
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

// ---------- Step v1.0: view-model kartu Aktivitas Olahraga 7 hari ----------
// Salinan identik di klien; dibuktikan tes AG24. View-model hanya
// memformat angka pipeline (durasi jam/menit, jarak koma desimal
// Indonesia) dan menyusun teks chip per cabang — urutan sesi = urutan
// payload (terbaru di atas, dari pipeline). Kartu TERLIPAT secara
// default dengan footer AI INSIGHT selalu terlihat.
export function fmtDurasiMenitId(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || !Number.isFinite(totalMinutes)) return "—";
  const m = Math.round(totalMinutes);
  const h = Math.floor(m / 60);
  const sisa = m % 60;
  if (h > 0) return sisa > 0 ? `${h}j ${sisa}m` : `${h}j`;
  return `${sisa} mnt`;
}

export function fmtKmDesimalId(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return "—";
  return `${km.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`;
}

// Hotfix v1.0.1 (A5): chip ringkasan dibangun dari DAFTAR AKTIVITAS —
// nama aktivitas ASLI Garmin + hari singkat ("Banyumas Running • Jum",
// "Tennis • Sel"), BUKAN chip kategori generik bySport. Bila sesi > 4,
// tampil SPORTS_MAX_CHIPS aktivitas TERBARU + 1 chip ringkasan
// "+N lainnya" (summary=true); panel ekspansi tetap memuat semua sesi.
export interface SportsChipVM { sportKey: string; text: string; summary: boolean }

export const SPORTS_MAX_CHIPS = 4;

// Hari singkat dari dateLabel aktivitas ("Jum, 28 Nov" → "Jum").
export function sportsDayShort(dateLabel: string | null | undefined): string | null {
  if (!dateLabel) return null;
  const head = dateLabel.split(",")[0]?.trim() ?? "";
  return head.length ? head : null;
}

export interface SportsActivityVM {
  id: number | string;
  sportKey: string;
  title: string | null;
  dateLabel: string | null;
  timeRange: string | null;
  durationTeks: string;
  distanceKm: number | null;
  distanceTeks: string | null;
  avgPace: string | null;
  avgHr: number | null;
  maxHr: number | null;
  // Lebar mini-bar zona HR (persen apa adanya dari pipeline); null bila
  // hrZonesPct null → bar disembunyikan.
  zoneWidths: [number, number, number, number, number] | null;
}

export interface SportsSummaryCardVM {
  totalSessions: number | null;
  totalDurationTeks: string;
  totalDistanceTeks: string;
  chips: SportsChipVM[];
  activities: SportsActivityVM[];
  aiInsight: string | null;
  collapsedByDefault: true;
}

export function sportsSummaryCardView(block: SportsSummary | null | undefined): SportsSummaryCardVM | null {
  if (!block) return null;
  const acts = block.activities ?? [];
  const chipOf = (a: (typeof acts)[number]): SportsChipVM => {
    const day = sportsDayShort(a.dateLabel);
    const title = (a.title ?? "").trim() || "Aktivitas";
    return { sportKey: a.sportKey, text: day ? `${title} • ${day}` : title, summary: false };
  };
  const chips: SportsChipVM[] = acts.length > SPORTS_MAX_CHIPS
    ? [...acts.slice(0, SPORTS_MAX_CHIPS).map(chipOf), { sportKey: "lainnya", text: `+${acts.length - SPORTS_MAX_CHIPS} lainnya`, summary: true }]
    : acts.map(chipOf);
  const activities: SportsActivityVM[] = (block.activities ?? []).map((a) => {
    const z = a.hrZonesPct;
    const zoneWidths: SportsActivityVM["zoneWidths"] = z
      ? [z.z1 ?? 0, z.z2 ?? 0, z.z3 ?? 0, z.z4 ?? 0, z.z5 ?? 0]
      : null;
    return {
      id: a.id,
      sportKey: a.sportKey,
      title: a.title ?? null,
      dateLabel: a.dateLabel ?? null,
      timeRange: a.timeRange ?? null,
      durationTeks: fmtDurasiMenitId(a.durationMinutes),
      distanceKm: a.distanceKm ?? null,
      distanceTeks: a.distanceKm != null ? fmtKmDesimalId(a.distanceKm) : null,
      avgPace: a.avgPace ?? null,
      avgHr: a.avgHr ?? null,
      maxHr: a.maxHr ?? null,
      zoneWidths,
    };
  });
  return {
    totalSessions: block.totalSessions ?? null,
    totalDurationTeks: fmtDurasiMenitId(block.totalDurationMinutes),
    totalDistanceTeks: fmtKmDesimalId(block.totalDistanceKm),
    chips,
    activities,
    aiInsight: block.aiInsight ?? null,
    collapsedByDefault: true,
  };
}

// ---------- Step v1.0: model cangkang aplikasi (dock, status sync, Diagnostik) ----------
// Konstanta + fungsi MURNI yang dipakai klien untuk dock navigasi 5
// item, baris status sync ringkas, dan menu Diagnostik bersih; salinan
// identik di klien, dibuktikan tes AG25. Tidak ada emoji di label mana
// pun — ikon dirujuk dengan NAMA komponen Lucide.
export const NAV_DOCK_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "LayoutGrid" },
  { id: "tren", label: "Tren & Aktivitas", icon: "Activity" },
  { id: "chat", label: "Tanya AI", icon: "Sparkles" },
  { id: "jurnal", label: "Jurnal", icon: "BookOpen" },
  { id: "lainnya", label: "Lainnya", icon: "SlidersHorizontal" },
] as const;

export const NAV_DOCK_CLASS = "sticky top-2 z-30 grid grid-cols-5 gap-1 rounded-2xl bg-[#020617]/90 border border-white/20 p-1 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px] md:max-w-2xl";

export const NAV_ACTIVE_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";

export const NAV_ACTIVE_ICON_CLASS = "text-[#0f172a]";

// ---------- Overhaul Glassmorphism + Dark Mode (OLED) — perintah user
// 2026-12-02; dokumen resmi garmin_base_graph/docs/DESAIN_GLASS_OLED.md
// ----------
// Token tema (bukti kontras ≥4,5:1 dihitung dari nilai-nilai ini —
// jangan diganti di luar token). Salinan identik di server; dikunci
// tes AG55. Kelas dock di atas memakai token kaca pekat yang sama
// (bg-[#020617]/90 = isi rgba(2,6,23,0.90), border-white/20 =
// rgba(255,255,255,0.20), backdrop-blur-[20px]); tab aktif memakai
// isian aksen #22C55E dengan teks gelap #0F172A (teks putih di atas
// aksen hanya 2,28:1 — GAGAL).
// REVISI "KACA TERLIHAT" (perintah user 2026-12-02 11:50, contoh rasa
// visual uupm.cc): ronde sebelumnya membuktikan kaca 0,82 di atas
// hitam polos LULUS kontras tetapi efek kacanya TIDAK TERLIHAT (kartu
// terbaca blok gelap pekat — tidak ada cahaya di belakang kaca untuk
// diburamkan/ditembus). Revisi ini: (1) latar halaman membawa pendar
// gradien kalem (token gradien* di bawah; kelas .latar-glow di
// theme.css); (2) isi kartu turun ke 0,55 + garis tepi 0,26 + kilau
// tepi atas pada bayangan, supaya tembus cahaya & blur sungguh
// terasa; (3) kontras DIBUKTIKAN ULANG dengan skrip sampel geometri
// gradien (grid 200×200, portrait HP + desktop).
// REVISI "GRADIEN LEBIH KAYA" (perintah user 2026-12-02 12:03: "Buat
// warna gradient lebih banyak, warnanya tetap harmonis dan elegan
// seperti contoh"): pendar diperbanyak dari 4 menjadi 8 lapis —
// keluarga dingin biru 0,42 → indigo 0,22 (BARU) → ungu violet 0,13
// (BARU) → langit 0,16 → teal 0,10 (BARU) → hijau 0,12, diseimbangkan
// aksen hangat amber 0,34 di kanan bawah + mawar 0,08 (BARU) sangat
// redup di kiri bawah. Sampel geometri ulang atas 8 lapis: titik
// latar paling terang hanya lum 0,019 (#132548, tumpang tindih
// biru+indigo+langit) sehingga semua teks tetap ≥4,5:1 — terburuk
// kartu 0,55: utama 15,95 · sekunder 6,51 · prioritas 6,20; teks
// langsung di atas gradien: sekunder 5,90 · prioritas 5,62. Elemen lengket (dock,
// Kembali, komposer chat) tetap kaca PEKAT 0,90 sesuai aturan elemen
// lengket dokumen desain Bagian 3.5 — di belakangnya bisa ada isi
// terang bergerak (peta rute, gelembung aksen), jadi set latar ujinya
// tetap memuat terang terburuk #9CA3AF (sekunder pekat 7,03:1).
export const TEMA_GLASS_OLED = {
  latarDasar: "#000000",
  kartuIsi: "rgba(15, 23, 42, 0.55)",
  kartuBlurPx: 16,
  kartuBorder: "rgba(255, 255, 255, 0.26)",
  kartuBayangan: "inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 32px rgba(0, 0, 0, 0.45)",
  kartuRadiusPx: 16,
  pekatIsi: "rgba(2, 6, 23, 0.90)",
  pekatBlurPx: 20,
  gradienBiru: "rgba(37, 99, 235, 0.42)",
  gradienIndigo: "rgba(99, 102, 241, 0.22)",
  gradienLangit: "rgba(56, 189, 248, 0.16)",
  gradienUngu: "rgba(139, 92, 246, 0.13)",
  gradienHijau: "rgba(34, 197, 94, 0.12)",
  gradienTeal: "rgba(45, 212, 191, 0.10)",
  gradienMawar: "rgba(244, 114, 182, 0.08)",
  gradienAmber: "rgba(217, 119, 6, 0.34)",
  teksUtama: "#F8FAFC",
  teksSekunder: "#94A3B8",
  aksen: "#22C55E",
  teksDiAksen: "#0F172A",
  statusBaik: "#A3E635",
  statusPerhatian: "#FBBF24",
  statusPrioritas: "#FB7185",
  seriUtama: "#38BDF8",
  seriKedua: "#A78BFA",
  seriPembanding: "#FBBF24",
} as const;

// Kontrol "Kembali" lengket di halaman detail aktivitas (usulan 5b
// dokumen desain): kaca pekat + sasaran sentuh ≥44px, selalu terjangkau
// tanpa menggulir ke atas; isi halaman mengalir di bawahnya dengan
// jarak penyeimbang dari susunan lengket itu sendiri.
export const KEMBALI_LENGKET_CLASS = "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-[#020617]/90 px-4 py-2 text-sm font-semibold text-[#f8fafc] shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-[20px]";

// Label saklar Tren utuh (usulan 5c dokumen desain): nilai internal
// tetap "7H"/"14H" (kontrak model Tren AG25/AG48 tidak berubah); yang
// tampil ke user adalah label utuh satu baris (whitespace-nowrap).
export const TREN_RANGE_LABELS: Record<"7H" | "14H", string> = { "7H": "7 hari", "14H": "14 hari" };

export const TREN_SAKLAR_AKTIF_CLASS = "bg-[#22c55e] text-[#0f172a] shadow-sm";

// Kepadatan Data-Dense Dashboard (arahan tambahan user 2026-12-02 11:38,
// dari skill UI/UX Pro Max --domain style "data-dense dashboard"):
// direkonsiliasi dengan pagar proyek — kepadatan dicapai lewat jarak &
// susunan panel (gap grid 8px, padding kartu 12px, skala jarak
// 8/12/16/24/32px, grid ringkasan melebar ke 3–4 kolom desktop), BUKAN
// dengan mengecilkan kontrol (sasaran sentuh tetap ≥44px, jarak antar
// kontrol ≥8px) atau teks (isi ≥14px, label kecil pendukung ≥12px).
// Salinan identik di server; dikunci tes AG55.
export const KEPADATAN_DATA_DENSE = {
  gapGridPx: 8,
  paddingKartuPx: 12,
  skalaJarakPx: [8, 12, 16, 24, 32],
  lantaiLabelPx: 12,
  lantaiTeksIsiPx: 14,
  sasaranSentuhPx: 44,
} as const;
