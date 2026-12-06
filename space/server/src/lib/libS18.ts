// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 18 dari 27; perilaku identik, hanya struktur berkas.
import { type Ctx } from "@hatch/space-sdk";






import type { LifeEvents } from "./libS04";

import { LOGGER_ASAL_SAH, LOGGER_KELAS_KE_PRESET, LOGGER_PRESET_JENJANG_1, LOGGER_STATUS_KONFIRMASI_SAH, LOGGER_SUMBER_CHAT, LOGGER_SUMBER_SAH, PREPARED_KOSONG, hitungDurasiMenitLogger, lifeEventPresetsOf, loggerKelasUntukPreset, validasiJamLogger } from "./libS17";
import type { LifeEventPreset, LifeEventRequest, LifeEventRequestInput, PreparedLifeEventFields, PreparedLifeEventRequest } from "./libS17";
import type { DiagnosticsPayload } from "./libS20";
import { writeDiagnostics } from "./libS21";


export function prepareLifeEventRequest(
  input: LifeEventRequestInput,
  presets: LifeEventPreset[],
): PreparedLifeEventRequest {
  // --- kind "hapus": jalur lama (eventId, CLI life_events.py) ATAU
  // koreksi-hapus logger (targetId, CLI logger_konteks.py). ---
  if (input.kind === "hapus") {
    const targetId = input.targetId ?? input.eventId ?? null;
    if (targetId == null || targetId === "") {
      return { ok: false, error: "Permintaan hapus harus membawa id event yang akan dihapus." };
    }
    return {
      ok: true, ...PREPARED_KOSONG,
      // targetId terisi → koreksi-hapus logger; selain itu jalur lama.
      targetId: input.targetId ?? null,
      eventId: input.targetId != null ? null : (input.eventId ?? null),
    };
  }
  // --- kind "tolak": usulan Jenjang 1 yang dibatalkan/ditolak user.
  // Tidak ada entri yang disimpan; agen mencatat penolakannya lewat
  // logger_konteks.py tolak (bahan kalibrasi pengusul). ---
  if (input.kind === "tolak") {
    const tanggal = (input.tanggal ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      return { ok: false, error: "Tanggal usulan yang ditolak harus berformat YYYY-MM-DD." };
    }
    const kelas = (input.kelas ?? "").trim() || loggerKelasUntukPreset(input.tipe ?? null);
    if (!kelas || !(kelas in LOGGER_KELAS_KE_PRESET)) {
      return { ok: false, error: `Kelas konteks "${input.kelas ?? ""}" tidak dikenal untuk permintaan tolak.` };
    }
    const presetSah = LOGGER_KELAS_KE_PRESET[kelas] ?? [];
    const tipe = (input.tipe ?? "").trim() || (presetSah[0] ?? null);
    if (!tipe || !presetSah.includes(tipe)) {
      return { ok: false, error: `Tipe "${input.tipe ?? ""}" bukan preset kelas ${kelas}.` };
    }
    const teks = (input.catatan ?? "").trim();
    if (!teks) {
      return { ok: false, error: "Permintaan tolak wajib membawa teks asli usulan yang ditolak." };
    }
    return {
      ok: true, ...PREPARED_KOSONG,
      tanggal, tipe, kelas,
      catatan: teks,
      alasan: (input.alasan ?? "").trim() || "dibatalkan user",
    };
  }
  // --- kind "edit": koreksi entri yang SAMA (targetId dipertahankan).
  // Hanya field yang diberikan yang divalidasi & diteruskan ke
  // logger_konteks.py koreksi-edit; field absen = tidak diubah. ---
  if (input.kind === "edit") {
    const targetId = input.targetId ?? input.eventId ?? null;
    if (targetId == null || targetId === "") {
      return { ok: false, error: "Permintaan edit harus membawa targetId entri yang dikoreksi." };
    }
    const out: PreparedLifeEventFields = { ...PREPARED_KOSONG, targetId };
    if (input.tanggal != null && input.tanggal !== "") {
      const tanggal = input.tanggal.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
        return { ok: false, error: "Tanggal jurnal harus berformat YYYY-MM-DD." };
      }
      out.tanggal = tanggal;
    }
    let presetEdit: LifeEventPreset | null = null;
    if (input.tipe != null && input.tipe !== "") {
      presetEdit = presets.find((p) => p.id === input.tipe) ?? null;
      if (!presetEdit) {
        return { ok: false, error: `Tipe jurnal "${input.tipe}" tidak dikenal — pilih salah satu preset dari config.` };
      }
      out.tipe = presetEdit.id;
      out.kelas = loggerKelasUntukPreset(presetEdit.id);
    }
    if (input.kelas != null && input.kelas !== "") {
      const kelas = input.kelas.trim();
      if (!(kelas in LOGGER_KELAS_KE_PRESET)) {
        return { ok: false, error: `Kelas konteks "${kelas}" tidak dikenal.` };
      }
      if (out.tipe && !(LOGGER_KELAS_KE_PRESET[kelas] ?? []).includes(out.tipe)) {
        return { ok: false, error: `Tipe "${out.tipe}" bukan preset kelas ${kelas}.` };
      }
      out.kelas = kelas;
    }
    if (input.label != null && input.label.trim() !== "") out.label = input.label.trim();
    if (input.catatan != null && input.catatan.trim() !== "") out.catatan = input.catatan.trim();
    const errJamE1 = validasiJamLogger(input.jamMulai, "jamMulai");
    if (errJamE1) return { ok: false, error: errJamE1 };
    const errJamE2 = validasiJamLogger(input.jamSelesai, "jamSelesai");
    if (errJamE2) return { ok: false, error: errJamE2 };
    out.jamMulai = input.jamMulai ? input.jamMulai : null;
    out.jamSelesai = input.jamSelesai ? input.jamSelesai : null;
    if (presetEdit && presetEdit.skalaMin != null && presetEdit.skalaMaks != null) {
      const v = input.nilaiAngka;
      if (v == null || !Number.isFinite(v) || v < presetEdit.skalaMin || v > presetEdit.skalaMaks) {
        return { ok: false, error: `Nilai ${presetEdit.label} wajib diisi antara ${presetEdit.skalaMin} dan ${presetEdit.skalaMaks}.` };
      }
      out.nilaiAngka = v;
    } else if (input.nilaiAngka != null) {
      out.nilaiAngka = input.nilaiAngka;
    }
    if (typeof input.kecualikanBaseline === "boolean") out.kecualikanBaseline = input.kecualikanBaseline;
    return { ok: true, ...out };
  }
  // --- kind "tambah" ---
  const tanggal = (input.tanggal ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    return { ok: false, error: "Tanggal jurnal harus berformat YYYY-MM-DD." };
  }
  const preset = presets.find((p) => p.id === input.tipe);
  if (!preset) {
    return { ok: false, error: `Tipe jurnal "${input.tipe ?? ""}" tidak dikenal — pilih salah satu preset dari config.` };
  }
  let nilaiAngka: number | null = null;
  if (preset.skalaMin != null && preset.skalaMaks != null) {
    const v = input.nilaiAngka;
    if (v == null || !Number.isFinite(v) || v < preset.skalaMin || v > preset.skalaMaks) {
      return { ok: false, error: `Nilai ${preset.label} wajib diisi antara ${preset.skalaMin} dan ${preset.skalaMaks}.` };
    }
    nilaiAngka = v;
  }
  // Field logger (SI-72): kelas harus memetakan ke preset ini; jam
  // format HH:MM; sumber/asal/status hanya nilai yang sah.
  let kelas: string | null = null;
  if (input.kelas != null && input.kelas !== "") {
    kelas = input.kelas.trim();
    if (!(kelas in LOGGER_KELAS_KE_PRESET)) {
      return { ok: false, error: `Kelas konteks "${kelas}" tidak dikenal.` };
    }
    if (!(LOGGER_KELAS_KE_PRESET[kelas] ?? []).includes(preset.id)) {
      return { ok: false, error: `Tipe "${preset.id}" bukan preset kelas ${kelas}.` };
    }
  } else {
    kelas = loggerKelasUntukPreset(preset.id);
  }
  const errJam1 = validasiJamLogger(input.jamMulai, "jamMulai");
  if (errJam1) return { ok: false, error: errJam1 };
  const errJam2 = validasiJamLogger(input.jamSelesai, "jamSelesai");
  if (errJam2) return { ok: false, error: errJam2 };
  const sumber = input.sumber != null && input.sumber !== "" ? input.sumber.trim() : null;
  if (sumber != null && !LOGGER_SUMBER_SAH.has(sumber)) {
    return { ok: false, error: `Sumber logger "${sumber}" tidak dikenal.` };
  }
  const asalPemicu = input.asalPemicu != null && input.asalPemicu !== "" ? input.asalPemicu.trim() : null;
  if (asalPemicu != null && !LOGGER_ASAL_SAH.has(asalPemicu)) {
    return { ok: false, error: `Asal pemicu "${asalPemicu}" tidak dikenal.` };
  }
  let statusKonfirmasi = input.statusKonfirmasi != null && input.statusKonfirmasi !== "" ? input.statusKonfirmasi.trim() : null;
  if (statusKonfirmasi != null && !LOGGER_STATUS_KONFIRMASI_SAH.has(statusKonfirmasi)) {
    return { ok: false, error: `Status konfirmasi "${statusKonfirmasi}" tidak dikenal.` };
  }
  const durasiDisebutMenit = input.durasiDisebutMenit ?? null;
  if (durasiDisebutMenit != null && (!Number.isFinite(durasiDisebutMenit) || durasiDisebutMenit <= 0 || durasiDisebutMenit > 1440)) {
    return { ok: false, error: "Durasi yang disebut harus antara 1 dan 1440 menit." };
  }
  // Aturan confirmed Jenjang 1 (SI-72 butir 1b — meniru aturan
  // confirmed rekam medis): permintaan dari CHAT LOGGER untuk preset
  // sakit / obat_suplemen TANPA confirmed === true DITOLAK. Ketukan
  // SI-39 adalah konfirmasi eksplisit user itu sendiri (tanpa dialog
  // tambahan), dan formulir Jurnal adalah tindakan eksplisit di
  // formulir — keduanya di luar jalur chat logger ini.
  const dariChatLogger = sumber != null && LOGGER_SUMBER_CHAT.has(sumber);
  if (dariChatLogger && LOGGER_PRESET_JENJANG_1.has(preset.id)) {
    if (input.confirmed !== true) {
      return { ok: false, error: `Catatan ${preset.label} dari chat wajib konfirmasi eksplisit pengguna dulu (confirmed) sebelum disimpan — tampilkan usulannya dan tunggu jawaban "ya".` };
    }
    if (statusKonfirmasi === "terima_langsung") {
      return { ok: false, error: `Catatan ${preset.label} tidak boleh berstatus terima_langsung — kelas ini selalu terkonfirmasi.` };
    }
    statusKonfirmasi = "terkonfirmasi";
  }
  if (statusKonfirmasi == null) {
    if (sumber === "chat_logger_terkonfirmasi" || sumber === "ketuk_satu") statusKonfirmasi = "terkonfirmasi";
    else if (sumber === "chat_logger_terima_langsung") statusKonfirmasi = "terima_langsung";
  }
  const catatan = (input.catatan ?? "").trim();
  const labelBebas = (input.label ?? "").trim();
  return {
    ok: true,
    tanggal,
    tipe: preset.id,
    label: labelBebas ? labelBebas : preset.label,
    nilaiAngka,
    catatan: catatan ? catatan : null,
    kecualikanBaseline: typeof input.kecualikanBaseline === "boolean" ? input.kecualikanBaseline : preset.kecualikanDefault,
    eventId: null,
    kelas,
    jamMulai: input.jamMulai ? input.jamMulai : null,
    jamSelesai: input.jamSelesai ? input.jamSelesai : null,
    durasiDisebutMenit,
    statusKonfirmasi,
    asalPemicu,
    sumber,
    confirmed: typeof input.confirmed === "boolean" ? input.confirmed : null,
    targetId: null,
    alasan: null,
  };
}

// Penanda Jurnal satu tanggal — FUNGSI MURNI (salinan identik di klien;
// dibuktikan tes J02): tanggal dengan event → penanda catatan berlabel
// event-nya; tanggal di tanggalDikecualikan → penanda pengecualian
// baseline yang BERBEDA. Blok absen (snapshot lama) → tanpa penanda.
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

// Konteks AI untuk Jurnal (D36): event terbaru + tanggal yang
// dikecualikan dari baseline + kalimat arahan agar model memakai catatan
// ini sebagai PENJELAS anomali (mis. HRV rendah pada tanggal bertanda
// sakit dijelaskan oleh sakitnya, bukan penurunan kebugaran). Null bila
// blok belum tersimpan atau kosong — konteks lama tidak berubah. Tidak
// ada kredensial apa pun di blok ini (hanya catatan user sendiri).
export const AI_LIFE_EVENTS_INSTRUCTION = "Gunakan catatan jurnal ini sebagai konteks PENJELAS anomali: bila nilai pada suatu tanggal menyimpang dari baseline pribadi dan tanggal itu memiliki catatan (mis. bertanda sakit, perjalanan, atau kafein sore), jelaskan penyimpangannya dengan catatan itu — HRV yang turun pada tanggal bertanda sakit dijelaskan oleh kondisi sakit, bukan penurunan kebugaran. Tanggal yang dikecualikan dari baseline memang tidak ikut membentuk rentang normal pribadi.";

export function buildAiLifeEventsContext(le: LifeEvents | null): string | null {
  if (!le || (le.events.length === 0 && le.tanggalDikecualikan.length === 0)) return null;
  const lines: string[] = ["JURNAL KEJADIAN HIDUP (life events, 30 hari terakhir — dicatat pengguna lewat tab Jurnal):"];
  for (const e of le.events) {
    lines.push(`- ${e.tanggal}: ${e.label}${e.nilaiAngka != null ? ` (nilai ${e.nilaiAngka})` : ""}${e.catatan ? ` — ${e.catatan}` : ""}${e.kecualikanBaseline ? " [dikecualikan dari baseline]" : ""}`);
  }
  if (le.tanggalDikecualikan.length) {
    lines.push(`Tanggal dikecualikan dari perhitungan baseline pribadi: ${le.tanggalDikecualikan.join(", ")}.`);
  }
  lines.push(AI_LIFE_EVENTS_INSTRUCTION);
  return lines.join("\n");
}

// ---------- SI-72 (D167-G): protokol Logger Konteks pada chat AI ----------
// Segmen instruksi sistem yang ditambahkan assembleAiChat ke SEMUA
// jalur chat (bawaan askAi + bundel Direct Gemini), di luar prompt
// inti padat buildAiSystemInstruction (pola komposisi yang sama
// dengan aturanPakai/aturanSitasi berkas konteks). AI di sini HANYA
// penyaring & penterjemah: ia mengklasifikasikan cerita user ke
// taksonomi dan menyusun usulan terstruktur dalam blok ```logger;
// Space yang memvalidasi (prepareLifeEventRequest), mencatat
// permintaan, dan menyusun struknya — angka & keputusan simpan tidak
// pernah berasal dari kata model.
export const AI_LOGGER_PROTOCOL = [
  "PROTOKOL LOGGER KONTEKS (SI-72): kamu juga pencatat konteks harian pengguna. Bedakan CERITA konteks (kejadian/perasaan hari ini atau kemarin yang diceritakan pengguna) dari PERTANYAAN data.",
  "- CERITA: klasifikasikan ke kelas konteks: gejala_badan, perjalanan, beban_kerja, peristiwa_emosi, konsumsi, obat_suplemen, lingkungan, sosial, perilaku_tidur, perasaan_pagi, lainnya — satu cerita boleh beberapa kelas. Di AKHIR jawabanmu tambahkan blok ```logger berisi array JSON usulan dengan field: aksi (\"simpan\"|\"usulan\"|\"tolak\"|\"edit\"|\"hapus\"), kelas, tipe (preset: gejala_badan→sakit; perjalanan→perjalanan; beban_kerja→kerja_larut; peristiwa_emosi→peristiwa_emosi; konsumsi→kafein_sore|makan_larut; obat_suplemen→obat_suplemen; lingkungan→lingkungan; sosial→sosial; perilaku_tidur→tidur_siang|tenis_malam; perasaan_pagi→perasaan_pagi; lainnya→catatan_bebas), tanggal (YYYY-MM-DD dari kata pengguna: hari ini/kemarin), label (ringkasan setia kata pengguna), nilaiAngka (khusus perasaan_pagi: angka yang disebut pengguna sendiri), jamMulai/jamSelesai (HH:MM, HANYA bila pengguna menyebut jamnya), durasiDisebutMenit (hanya bila pengguna menyebut durasi), catatan (teks asli pengguna UTUH), asalPemicu (\"spontan\"|\"ditanya_deviasi\"|\"ditanya_biasa\"), targetId (khusus edit/hapus: id entri dari ingatanKonteks), confirmed (true/false). Intensitas selalu kata pengguna — JANGAN diangkakan.",
  "- Jenjang 1 (gejala_badan & obat_suplemen): JANGAN langsung menyimpan. Tampilkan usulan ringkasnya dalam jawaban dan minta konfirmasi pengguna; blokmu beraksi \"usulan\". Hanya bila pengguna menyetujui pada pesan berikutnya, kirim aksi \"simpan\" dengan confirmed:true dan sumber \"chat_logger_terkonfirmasi\". Bila pengguna menolak atau membatalkan, kirim aksi \"tolak\" dan tegaskan bahwa tidak ada yang tersimpan.",
  "- Jenjang 2 (kelas lain + perasaan_pagi): kirim aksi \"simpan\" dengan sumber \"chat_logger_terima_langsung\". Sistem menambahkan struk satu baris per entri ke jawabanmu — jangan membuat struk atau mengaku sudah tersimpan di luar blok itu.",
  "- Teks samar atau multi-tafsir: JANGAN menebak dan jangan kirim blok — tanyakan MAKSIMAL SATU pertanyaan pilihan singkat.",
  "- Koreksi & hapus lewat bahasa bebas (mis. \"yang tadi salah tanggal\", \"hapus catatan perjalanan kemarin\"): kirim aksi \"edit\" atau \"hapus\" dengan targetId entri YANG SAMA dari ingatanKonteks — bukan entri baru.",
  "- Pertanyaan riwayat konteks (\"terakhir kali aku ... kapan\", \"berapa kali ...\") dijawab HANYA dari bagian ingatanKonteks; yang tidak ada di sana jawab \"belum tercatat\".",
  "- Pagar tetap: JANGAN memberi diagnosis atau saran medis dari catatan gejala. JANGAN PERNAH menyebut angka \"bobot pengaruh\" versimu sendiri — kaitan konteks dengan data hanya boleh dikutip dari blok terhitung dengan kata wajibnya.",
].join("\n");

// Ekstraksi blok ```logger dari jawaban model — FUNGSI MURNI: blok
// dibuang dari teks tampil (bagaimanapun isinya), JSON yang lolos
// parse menjadi daftar usulan mentah; blok rusak dibuang senyap
// (jawaban tetap tampil, tidak ada permintaan rekaan).
export interface LoggerUsulanMentah {
  aksi?: unknown; kelas?: unknown; tipe?: unknown; tanggal?: unknown;
  label?: unknown; nilaiAngka?: unknown; jamMulai?: unknown;
  jamSelesai?: unknown; durasiDisebutMenit?: unknown; catatan?: unknown;
  asalPemicu?: unknown; sumber?: unknown; confirmed?: unknown;
  targetId?: unknown; alasan?: unknown;
}

export function ekstrakBlokLogger(teks: string): { bersih: string; usulan: LoggerUsulanMentah[] } {
  const usulan: LoggerUsulanMentah[] = [];
  const bersih = teks.replace(/```logger\s*\n?([\s\S]*?)```/g, (_m, isi: string) => {
    try {
      const parsed: unknown = JSON.parse(isi.trim());
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      for (const u of arr) {
        if (u != null && typeof u === "object") usulan.push(u as LoggerUsulanMentah);
      }
    } catch { /* blok rusak: dibuang tanpa permintaan */ }
    return "";
  }).replace(/\n{3,}/g, "\n\n").trim();
  return { bersih, usulan };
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

// Jendela koreksi BEBAS (SI-72, tambahan skop user 12:48): entri
// berumur < 48 jam sejak dibuat DAN belum terbaca sinkron mana pun
// (dibuat sesudah asOf snapshot tersimpan). dibuatPada tak terbaca →
// dianggap DI LUAR jendela bebas (jujur: perlakukan sebagai sudah
// terbaca). Salinan identik di klien untuk Card Memori Logger.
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

export const LOGGER_CATATAN_JENDELA_LEWAT = "Catatan itu sudah ikut terbaca pada sinkron sebelumnya, jadi perubahannya berlaku mulai sinkron berikutnya.";

// Konstruktor permintaan dari hasil prepare — dipakai handler
// markLifeEventRequest DAN pemroses blok logger askAi agar bentuk
// permintaan yang tercatat selalu identik.
export function lifeEventRequestBaru(prepared: PreparedLifeEventFields): LifeEventRequest {
  const nowIso = new Date().toISOString();
  return {
    id: `jurnal-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    kind: "tambah",
    tanggal: prepared.tanggal,
    tipe: prepared.tipe,
    label: prepared.label,
    nilaiAngka: prepared.nilaiAngka,
    catatan: prepared.catatan,
    kecualikanBaseline: prepared.kecualikanBaseline,
    eventId: prepared.eventId,
    status: "menunggu",
    message: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    kelas: prepared.kelas,
    jamMulai: prepared.jamMulai,
    jamSelesai: prepared.jamSelesai,
    durasiDisebutMenit: prepared.durasiDisebutMenit,
    statusKonfirmasi: prepared.statusKonfirmasi,
    asalPemicu: prepared.asalPemicu,
    sumber: prepared.sumber,
    confirmed: prepared.confirmed,
    targetId: prepared.targetId,
    alasan: prepared.alasan,
  };
}

// Pemroses usulan logger dari jawaban model (askAi): memvalidasi
// SETIAP usulan lewat prepareLifeEventRequest (gerbang yang sama
// dengan action), mencatat permintaan yang lolos ke simpanan, dan
// menyusun STRUK satu baris per entri — disusun KODE, bukan model —
// agar salah kelas terlihat saat itu juga. Konflik durasi (durasi
// disebut vs hitungan kode dari jam, selisih > 15 menit — ambang yang
// sama dengan KonflikDurasi pipeline) TIDAK disimpan: struknya
// menanyakan selisihnya, tidak memilih diam-diam.
export async function prosesUsulanLogger(
  ctx: Ctx,
  usulanList: LoggerUsulanMentah[],
  diag: DiagnosticsPayload,
): Promise<string[]> {
  const struk: string[] = [];
  if (usulanList.length === 0) return struk;
  const presets = lifeEventPresetsOf(diag.snapshotConfig);
  const baru: LifeEventRequest[] = [];
  const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  for (const u of usulanList) {
    const aksi = strOrNull(u.aksi);
    if (aksi === "usulan") continue; // usulan Jenjang 1: teks model sendiri yang menampilkannya; belum ada permintaan
    const kelas = strOrNull(u.kelas);
    let tipe = strOrNull(u.tipe);
    if (!tipe && kelas && (LOGGER_KELAS_KE_PRESET[kelas]?.length ?? 0) === 1) {
      tipe = LOGGER_KELAS_KE_PRESET[kelas]?.[0] ?? null;
    }
    if (aksi === "simpan") {
      const jamMulai = strOrNull(u.jamMulai);
      const jamSelesai = strOrNull(u.jamSelesai);
      const disebut = numOrNull(u.durasiDisebutMenit);
      const hitung = hitungDurasiMenitLogger(jamMulai, jamSelesai);
      if (disebut != null && hitung != null && Math.abs(disebut - hitung) > 15) {
        struk.push(`Ada selisih durasi untuk catatan ${strOrNull(u.label) ?? tipe ?? "konteks"}: kamu menyebut ${fmtDurasiMenitLogger(disebut)}, sedangkan dari jam ${jamMulai}–${jamSelesai} terhitung ${fmtDurasiMenitLogger(hitung)}. Mana yang benar? Catatan ini belum disimpan.`);
        continue;
      }
      const jenjang1 = tipe != null && LOGGER_PRESET_JENJANG_1.has(tipe);
      const sumber = strOrNull(u.sumber) ?? (jenjang1 ? "chat_logger_terkonfirmasi" : "chat_logger_terima_langsung");
      const prepared = prepareLifeEventRequest({
        kind: "tambah",
        tanggal: strOrNull(u.tanggal), tipe, label: strOrNull(u.label),
        nilaiAngka: numOrNull(u.nilaiAngka), catatan: strOrNull(u.catatan),
        kelas, jamMulai, jamSelesai, durasiDisebutMenit: disebut,
        asalPemicu: strOrNull(u.asalPemicu), sumber,
        confirmed: typeof u.confirmed === "boolean" ? u.confirmed : null,
      }, presets);
      if (!prepared.ok) {
        struk.push(`Satu catatan tidak tersimpan: ${prepared.error}`);
        continue;
      }
      const req: LifeEventRequest = { ...lifeEventRequestBaru(prepared), kind: "tambah" };
      baru.push(req);
      const durasi = hitungDurasiMenitLogger(prepared.jamMulai, prepared.jamSelesai);
      const jamTeks = prepared.jamMulai && prepared.jamSelesai ? ` · ${prepared.jamMulai.replace(":", ".")}–${prepared.jamSelesai.replace(":", ".")}` : "";
      const durasiTeks = durasi != null ? ` · durasi terhitung ${fmtDurasiMenitLogger(durasi)}` : "";
      struk.push(`Tercatat: ${prepared.label ?? prepared.tipe} (kelas ${prepared.kelas ?? loggerKelasUntukPreset(prepared.tipe) ?? "lainnya"}) · ${fmtTanggalLogger(prepared.tanggal)}${jamTeks}${durasiTeks} — menunggu dieksekusi agen pada sinkron berikutnya.`);
    } else if (aksi === "tolak") {
      const prepared = prepareLifeEventRequest({
        kind: "tolak",
        tanggal: strOrNull(u.tanggal), tipe, kelas,
        catatan: strOrNull(u.catatan), alasan: strOrNull(u.alasan),
      }, presets);
      if (prepared.ok) {
        baru.push({ ...lifeEventRequestBaru(prepared), kind: "tolak" });
      }
      struk.push("Baik, usulan itu dibatalkan — tidak ada catatan yang tersimpan.");
    } else if (aksi === "edit" || aksi === "hapus") {
      const targetId = typeof u.targetId === "number" || typeof u.targetId === "string" ? u.targetId : null;
      const prepared = prepareLifeEventRequest({
        kind: aksi,
        targetId,
        tanggal: strOrNull(u.tanggal), tipe, label: strOrNull(u.label),
        nilaiAngka: numOrNull(u.nilaiAngka), catatan: strOrNull(u.catatan),
        kelas, jamMulai: strOrNull(u.jamMulai), jamSelesai: strOrNull(u.jamSelesai),
      }, presets);
      if (!prepared.ok) {
        struk.push(`Satu koreksi tidak tercatat: ${prepared.error}`);
        continue;
      }
      baru.push({ ...lifeEventRequestBaru(prepared), kind: aksi });
      const entri = (diag.lifeEvents?.events ?? []).find((e) => String(e.id) === String(targetId));
      const diLuar = entri ? !loggerDiJendelaBebas(entri.dibuatPada ?? null, diag.snapshotAsOf, Date.now()) : false;
      struk.push(aksi === "edit"
        ? `Koreksi tercatat untuk catatan yang sama (id ${targetId}) — akan diterapkan agen pada sinkron berikutnya.${diLuar ? ` ${LOGGER_CATATAN_JENDELA_LEWAT}` : ""}`
        : `Permintaan hapus tercatat untuk catatan (id ${targetId}) — akan diterapkan agen pada sinkron berikutnya.${diLuar ? ` ${LOGGER_CATATAN_JENDELA_LEWAT}` : ""}`);
    }
    // aksi lain / kosong: diabaikan senyap — tidak ada permintaan rekaan.
  }
  if (baru.length > 0) {
    await writeDiagnostics(ctx, {
      lifeEventRequests: [...baru, ...diag.lifeEventRequests].slice(0, 20),
    });
  }
  return struk;
}

// ---------- SI-72 (D167-G): Card Penjelas + Card Memori Logger ----------
// Model tampilan MURNI (salinan identik di klien App.tsx; dibuktikan
// tes AG89/AG90). Bahasa awam tanpa jargon; kartu ramping: judul +
// satu baris ringkas + poin kunci menonjol, rincian di expander.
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
