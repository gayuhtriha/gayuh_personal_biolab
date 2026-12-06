// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 10 dari 38; perilaku identik, hanya struktur berkas.
import { DIAG_ACCORDIONS } from "../viewModels/libC09";
import { baselineRangeBarView, semanticView } from "../viewModels/libC01";
import type { BaselineMetric, Dash, DashConfig } from "../viewModels/libC01";

export interface DiagnosticsViewVM {
  bannerText: string;
  pass: number;
  warn: number;
  fail: number;
  skip: number;
  // "Perlu Perhatian" — HANYA item WARN/FAIL, tidak pernah PASS/SKIP.
  perluPerhatian: { id: string; name: string; status: string }[];
  accordions: readonly { id: string; title: string; openByDefault: boolean }[];
}

export function diagnosticsViewModel(
  results: { id: string; name: string; status: string }[],
): DiagnosticsViewVM {
  const pass = results.filter((r) => r.status === "PASS").length;
  const warn = results.filter((r) => r.status === "WARN").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  const skip = results.filter((r) => r.status === "SKIP").length;
  return {
    bannerText: `${fail === 0 ? "Sistem Sehat" : "Sistem Perlu Perhatian"} · ${pass} PASS · ${warn} WARN · ${fail} FAIL`,
    pass,
    warn,
    fail,
    skip,
    perluPerhatian: results
      .filter((r) => r.status === "WARN" || r.status === "FAIL")
      .map((r) => ({ id: r.id, name: r.name, status: r.status })),
    accordions: DIAG_ACCORDIONS,
  };
}

// Pil status semantik di samping angka utama kartu (kosong bila
// view-model bukan mode semantik).
export function SemanticPill({ metric }: { metric: BaselineMetric | null | undefined }) {
  const v = semanticView(metric);
  if (v.mode !== "semantik") return null;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-2xs font-semibold ring-1 ${v.pillClass}`}>
      {v.labelMakna}
    </span>
  );
}

// Step v1.0: <BaselineRangeBar /> — batang rentang baseline gaya Garmin
// (kembar batang Baseline HRV 7 hari): lintasan dari scaleMinTeks ke
// scaleMaxTeks, pita kebiasaan 28h di antara bandStartPct–bandEndPct,
// garis median di medianPct, titik nilai hari ini di posisiPersen (skala
// lebar pipeline v6). SEMUA posisi dari field pipeline — tanpa statistik
// klien. Mode kalibrasi → teks kalibrasi saja; mode kosong (snapshot
// v1–v5 tanpa field skala) → tidak render apa pun.
export function BaselineRangeBar({ metric }: { metric: BaselineMetric | null | undefined }) {
  const v = baselineRangeBarView(metric);
  if (v.mode === "kalibrasi") {
    return <p className="mt-1.5 text-xs font-medium text-[var(--accent)]">Kebiasaanmu: masih mengumpulkan data — belum cukup untuk dibandingkan</p>;
  }
  if (v.mode !== "bar") return null;
  return (
    <div className="mt-2">
      <div
        className="relative h-2 w-full rounded-full bg-[var(--border)]"
        role="img"
        aria-label={`Rentang kebiasaanmu: skala ${v.scaleMinTeks} sampai ${v.scaleMaxTeks}, kebiasaan 28 hari di ${Math.round(v.bandStartPct)}–${Math.round(v.bandEndPct)}%, nilai hari ini di ${Math.round(v.dotPct)}%`}
      >
        <span
          className="absolute top-0 h-full rounded-full bg-[var(--accent)] opacity-35"
          style={{ left: `${v.bandStartPct}%`, width: `${Math.max(0, v.bandEndPct - v.bandStartPct)}%` }}
          aria-hidden
        />
        <span
          className="absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded bg-[var(--text)] opacity-70"
          style={{ left: `${v.medianPct}%` }}
          aria-hidden
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)]"
          style={{ left: `${v.dotPct}%`, backgroundColor: v.dotColor }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-micro text-[var(--dim)] tabular-nums">
        <span>{v.scaleMinTeks}</span>
        <span>Kebiasaan 28h</span>
        <span>{v.scaleMaxTeks}</span>
      </div>
    </div>
  );
}

// ---------- Step 0.9 (D36): Jurnal life_events (pola agen) ----------
// Salinan identik helper server (dibuktikan tes J01/J02). Preset sumber
// kebenarannya config.lifeEvents.preset; FALLBACK (isi persis config
// produksi v5) hanya selama blok config belum tersimpan.
export type LifeEvents = Dash["lifeEvents"];

export type LifeEvent = NonNullable<LifeEvents>["events"][number];

export type LifeEventRequest = Dash["lifeEventRequests"][number];

export type LifeEventPreset = { id: string; label: string; kecualikanDefault: boolean; skalaMin?: number | null; skalaMaks?: number | null };

// SI-72 (D167-G): FALLBACK kini isi persis config v9 (13 preset,
// termasuk peristiwa_emosi, obat_suplemen, lingkungan, sosial) —
// salinan identik server, dibuktikan tes AG88.
export const FALLBACK_LIFE_EVENT_PRESETS: LifeEventPreset[] = [
  { id: "sakit", label: "Sakit", kecualikanDefault: true },
  { id: "perjalanan", label: "Perjalanan", kecualikanDefault: false },
  { id: "tenis_malam", label: "Tenis malam", kecualikanDefault: false },
  { id: "kafein_sore", label: "Kafein sore", kecualikanDefault: false },
  { id: "makan_larut", label: "Makan larut", kecualikanDefault: false },
  { id: "kerja_larut", label: "Kerja larut", kecualikanDefault: false },
  { id: "tidur_siang", label: "Tidur siang", kecualikanDefault: false },
  { id: "perasaan_pagi", label: "Perasaan pagi", kecualikanDefault: false, skalaMin: 1, skalaMaks: 5 },
  { id: "peristiwa_emosi", label: "Peristiwa emosi", kecualikanDefault: false },
  { id: "obat_suplemen", label: "Obat/suplemen", kecualikanDefault: false },
  { id: "lingkungan", label: "Lingkungan", kecualikanDefault: false },
  { id: "sosial", label: "Kegiatan sosial", kecualikanDefault: false },
  { id: "catatan_bebas", label: "Catatan bebas", kecualikanDefault: false },
];

// ---------- SI-72 (D167-G): helper Logger Konteks (salinan server) ----------
// Taksonomi kelas -> preset (peta yang sama dengan pipeline
// logger_konteks.py & validasi server) + helper jendela koreksi,
// format tanggal/durasi, dan model Card Penjelas & Card Memori —
// semuanya salinan identik fungsi server, dibuktikan tes AG88–AG90.
export const LOGGER_KELAS_KE_PRESET: Record<string, readonly string[]> = {
  gejala_badan: ["sakit"],
  perjalanan: ["perjalanan"],
  beban_kerja: ["kerja_larut"],
  peristiwa_emosi: ["peristiwa_emosi"],
  konsumsi: ["kafein_sore", "makan_larut"],
  obat_suplemen: ["obat_suplemen"],
  lingkungan: ["lingkungan"],
  sosial: ["sosial"],
  perilaku_tidur: ["tidur_siang", "tenis_malam"],
  lainnya: ["catatan_bebas"],
  perasaan_pagi: ["perasaan_pagi"],
};

export function loggerKelasUntukPreset(tipe: string | null | undefined): string | null {
  if (!tipe) return null;
  for (const [kelas, presets] of Object.entries(LOGGER_KELAS_KE_PRESET)) {
    if (presets.includes(tipe)) return kelas;
  }
  return null;
}

export const JAM_HHMM_RE_CLIENT = /^([01]\d|2[0-3]):[0-5]\d$/;

export function hitungDurasiMenitLogger(jamMulai: string | null | undefined, jamSelesai: string | null | undefined): number | null {
  if (!jamMulai || !jamSelesai || !JAM_HHMM_RE_CLIENT.test(jamMulai) || !JAM_HHMM_RE_CLIENT.test(jamSelesai)) return null;
  const a = Number(jamMulai.slice(0, 2)) * 60 + Number(jamMulai.slice(3, 5));
  let b = Number(jamSelesai.slice(0, 2)) * 60 + Number(jamSelesai.slice(3, 5));
  if (b <= a) b += 24 * 60;
  return b - a;
}

export const LOGGER_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function fmtTanggalLogger(tanggal: string | null | undefined): string {
  if (!tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return tanggal ?? "—";
  const [, m = "01", d = "01"] = tanggal.split("-");
  return `${Number(d)} ${LOGGER_BULAN_SINGKAT[Number(m) - 1] ?? ""} ${tanggal.slice(0, 4)}`;
}

export function fmtDurasiMenitLogger(menit: number | null | undefined): string | null {
  if (menit == null || !Number.isFinite(menit) || menit <= 0) return null;
  const j = Math.floor(menit / 60);
  const s = menit % 60;
  if (j === 0) return `${s} menit`;
  return s === 0 ? `${j} jam` : `${j} jam ${s} menit`;
}

export function loggerDiJendelaBebas(dibuatPada: string | null | undefined, snapshotAsOf: string | null | undefined, nowMs: number): boolean {
  if (!dibuatPada) return false;
  const dibuatMs = Date.parse(dibuatPada);
  if (!Number.isFinite(dibuatMs)) return false;
  if (nowMs - dibuatMs >= 48 * 3600 * 1000) return false;
  if (snapshotAsOf) {
    const asOfMs = Date.parse(snapshotAsOf);
    if (Number.isFinite(asOfMs) && dibuatMs <= asOfMs) return false;
  }
  return true;
}

export const LOGGER_PENJELAS_JENDELA_FRASE = "Kamu bisa mengubah atau menghapus catatan dalam 2 hari pertama, atau sebelum catatan itu ikut terbaca pada sinkron berikutnya. Sesudah itu tetap bisa diubah atau dihapus, tetapi perubahannya berlaku mulai sinkron berikutnya.";

export interface LoggerPenjelasVM {
  judul: string;
  ringkas: string;
  poinKunci: string[];
  rincian: string[];
}

export function loggerPenjelasView(): LoggerPenjelasVM {
  return {
    judul: "Chat ini juga mencatat aktivitas & konteksmu",
    ringkas: "Bercerita saja dengan bahasa sehari-hari — AI menyaring ceritamu menjadi catatan konteks yang rapi.",
    poinKunci: [
      "Gejala & obat selalu ditanya dulu sebelum disimpan",
      "AI hanya penterjemah — pengaruh catatan ke datamu diputuskan hitungan kode, bukan kata AI",
      "Tersimpan aman di mesin ini sebagai konteks terverifikasi",
    ],
    rincian: [
      "Cara kerja: kamu bercerita konteks harimu (misalnya \"hari ini radang tenggorokan\" atau \"tadi perjalanan darat dari jam 5 sampai jam 11\"), AI menyaring dan menggolongkannya — perjalanan, gejala badan, kerja larut, dan sebagainya — lalu menyusunnya menjadi catatan terstruktur: tanggal, jam bila kamu menyebutnya, dan durasi yang dihitung kode dari jam itu.",
      "Khusus catatan gejala badan dan obat/suplemen, AI selalu menampilkan usulannya dan menunggu jawaban \"ya\" darimu sebelum menyimpan — karena satu catatan gejala yang salah golongan bisa mengubah cara datamu dibaca. Catatan lain tersimpan langsung, tetapi selalu dengan struk satu baris supaya kamu bisa langsung melihat bila ada yang salah golong dan memperbaikinya dengan satu kata.",
      LOGGER_PENJELAS_JENDELA_FRASE,
      "Privasi: catatan tersimpan di mesin ini. Teks cerita aslimu tidak tampil di laporan PDF dan tidak ikut dibaca sebagai bahan jawaban chat — yang dipakai untuk menjawab pertanyaan riwayat hanyalah tanggal dan label catatannya.",
    ],
  };
}

export interface LoggerMemoriEntriVM {
  id: number | string;
  tanggal: string;
  tanggalTeks: string;
  label: string;
  tipe: string;
  nilaiAngka: number | null;
  jamTeks: string | null;
  durasiTeks: string | null;
  statusTeks: string;
  diLuarJendela: boolean;
  penandaJendela: string | null;
}

export interface LoggerMemoriVM {
  kosong: boolean;
  pesanKosong: string;
  caraMulai: string;
  entri: LoggerMemoriEntriVM[];
  menunggu: { id: string; teks: string; statusTeks: string }[];
}

export const LOGGER_MEMORI_PENANDA_JENDELA = "sudah terbaca sinkron — perubahan berlaku sinkron berikutnya";

export function loggerMemoriView(
  le: LifeEvents | null | undefined,
  requests: readonly LifeEventRequest[],
  snapshotAsOf: string | null | undefined,
  nowMs: number,
): LoggerMemoriVM {
  const semua = (le?.events ?? []).filter((e) =>
    e.statusKonfirmasi == null || e.statusKonfirmasi === "terkonfirmasi" || e.statusKonfirmasi === "terima_langsung");
  const urut = [...semua].sort((a, b) => (a.tanggal === b.tanggal
    ? (Number(b.id) || 0) - (Number(a.id) || 0)
    : (a.tanggal < b.tanggal ? 1 : -1)));
  const entri: LoggerMemoriEntriVM[] = urut.slice(0, 8).map((e) => {
    const durasi = e.durasiMenit ?? hitungDurasiMenitLogger(e.jamMulai ?? null, e.jamSelesai ?? null);
    const diLuar = !loggerDiJendelaBebas(e.dibuatPada ?? null, snapshotAsOf ?? null, nowMs);
    return {
      id: e.id,
      tanggal: e.tanggal,
      tanggalTeks: fmtTanggalLogger(e.tanggal),
      label: e.label,
      tipe: e.tipe,
      nilaiAngka: e.nilaiAngka ?? null,
      jamTeks: e.jamMulai && e.jamSelesai ? `${e.jamMulai.replace(":", ".")}–${e.jamSelesai.replace(":", ".")}` : null,
      durasiTeks: durasi != null ? fmtDurasiMenitLogger(durasi) : null,
      statusTeks: e.statusKonfirmasi === "terkonfirmasi" ? "terkonfirmasi" : e.statusKonfirmasi === "terima_langsung" ? "terima langsung" : "tercatat",
      diLuarJendela: diLuar,
      penandaJendela: diLuar ? LOGGER_MEMORI_PENANDA_JENDELA : null,
    };
  });
  const menunggu = requests.filter((r) => r.status === "menunggu").map((r) => ({
    id: r.id,
    teks: r.kind === "tolak"
      ? `Penolakan usulan ${r.label ?? r.tipe ?? "konteks"} · ${fmtTanggalLogger(r.tanggal)}`
      : r.kind === "edit"
        ? `Koreksi catatan (id ${r.targetId ?? "—"})`
        : r.kind === "hapus"
          ? `Hapus catatan (id ${r.targetId ?? r.eventId ?? "—"})`
          : `${r.label ?? r.tipe ?? "Catatan"} · ${fmtTanggalLogger(r.tanggal)}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}`,
    statusTeks: "menunggu dieksekusi",
  }));
  return {
    kosong: entri.length === 0,
    pesanKosong: "Belum ada catatan konteks",
    caraMulai: "Mulai dengan bercerita konteks harimu di chat ini, atau ketuk label cepat di tab Jurnal.",
    entri,
    menunggu,
  };
}

export function lifeEventPresetsOf(config: DashConfig | null | undefined): LifeEventPreset[] {
  const p = config?.lifeEvents?.preset;
  return p && p.length ? p : FALLBACK_LIFE_EVENT_PRESETS;
}

export interface LifeEventMarkers {
  adaEvent: boolean;
  labels: string[];
  title: string | null;
  dikecualikan: boolean;
}

export function lifeEventMarkers(date: string, le: LifeEvents | null | undefined): LifeEventMarkers {
  if (!le) return { adaEvent: false, labels: [], title: null, dikecualikan: false };
  const labels = le.events.filter((e) => e.tanggal === date).map((e) => e.label);
  return {
    adaEvent: labels.length > 0,
    labels,
    title: labels.length ? labels.join(", ") : null,
    dikecualikan: le.tanggalDikecualikan.includes(date),
  };
}

// Penanda kecil Jurnal untuk satu tanggal (Rincian Harian): titik aksen
// berjudul label event + cincin merah "dikecualikan dari baseline".
// Kosong bila tanggal itu tanpa catatan & tidak dikecualikan.
export function LifeEventMarker({ markers }: { markers: LifeEventMarkers }) {
  if (!markers.adaEvent && !markers.dikecualikan) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {markers.adaEvent ? (
        <span
          className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]"
          role="img"
          title={`Catatan jurnal: ${markers.title ?? ""}`}
          aria-label={`Ada catatan jurnal: ${markers.title ?? ""}`}
        />
      ) : null}
      {markers.dikecualikan ? (
        <span
          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-micro font-semibold text-[var(--rose)] ring-1 ring-[var(--rose)]"
          role="img"
          title="Tanggal ini dikecualikan dari perhitungan baseline"
          aria-label="Tanggal dikecualikan dari baseline"
        >
          ⊘
        </span>
      ) : null}
    </span>
  );
}

// Step 0.8 (D34): gerbang elevasi halaman DETAIL — statistik & grafik
// elevasi hanya tampil bila daftar tampilan aktivitas memuat "elevasi"
// (salinan identik helper server; dibuktikan AG13).
export function detailShowsElevation(
  input: { tampilan?: string[] | null } | null | undefined,
): boolean {
  return Array.isArray(input?.tampilan) && input.tampilan.includes("elevasi");
}

// Step 0.7: kartu aktivitas adaptif per kategori (salinan identik helper
// server; dibuktikan tes AG13/AG14). Field tampil = perpotongan tampilan
// payload dengan nilai yang TERSEDIA; field tanpa nilai disembunyikan.
export interface ActivityCardInput {
  type?: string | null;
  kategori?: string | null;
  kategoriLabel?: string | null;
  tampilan?: string[] | null;
  startLocal?: string | null;
  distanceMeters?: number | null;
  durationSeconds?: number | null;
  avgHeartRate?: number | null;
  maxHeartRate?: number | null;
  calories?: number | null;
  elevationGain?: number | null;
  elevationGainMeters?: number | null;
  avgCadenceSpm?: number | null;
  avgPower?: number | null;
  avgSpeedMps?: number | null;
  pace?: unknown;
  hrZones?: unknown;
}

export interface ActivityCardField {
  key: string;
  label: string;
  value: string;
}

export const ACTIVITY_FIELD_LABELS: Record<string, string> = {
  jarak: "Jarak",
  pace: "Pace",
  kecepatan: "Kecepatan",
  durasi: "Durasi",
  hrRata: "HR rata-rata",
  hrMaks: "HR maks",
  elevasi: "Elevasi",
  kadens: "Kadens",
  power: "Power",
  zonaHR: "Zona HR",
  kalori: "Kalori",
  jamMulai: "Mulai",
  jamSelesai: "Selesai",
};

export function fmtDurasiKartu(sec: number): string {
  const totalSec = Math.round(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}j ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
