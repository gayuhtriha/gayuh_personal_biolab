// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 5 dari 38; perilaku identik, hanya struktur berkas.
import type { Dash } from "./libC01";
import { fmtAngkaAwam } from "./libC02";
import type { Healthspan, KecerdasanLari, KonteksHidup, RadarAnomali, RencanaAdaptif, StresResiliensi } from "./libC02";
import { LONJAKAN_LABEL_PERSIS, labelKeyakinanAwam, teksDariRecord } from "./libC03";
import type { KonteksHidupVM } from "./libC04";
import { fmtTanggalId } from "./libC06";
import { fmtDes1Id } from "../components/libC12";

export function konteksHidupView(block: KonteksHidup | null | undefined): KonteksHidupVM {
  const kosong: KonteksHidupVM = { tampil: false, saranTag: [], kandidatTeks: null, sinyal: [], catatan: null };
  if (!block) return kosong;
  const saranTag = block.pemicuException?.aktif === true ? (block.pemicuException.saranTag ?? []) : [];
  const kandidatTeks = teksDariRecord(block.kandidatPulih);
  return {
    tampil: saranTag.length > 0 || kandidatTeks != null,
    saranTag,
    kandidatTeks,
    sinyal: block.pemicuException?.aktif === true ? (block.pemicuException.sinyal ?? []) : [],
    catatan: block.catatan ?? null,
  };
}

export const RADAR_SINYAL_LABEL: Record<string, string> = {
  detakIstirahatNaik: "Detak istirahat naik dari kebiasaanmu",
  hrvTurun: "Daya pulih semalam (HRV) turun dari kebiasaanmu",
  napasNaik: "Napas lebih cepat dari kebiasaanmu",
  spo2Rendah: "Kadar oksigen darah semalam lebih rendah dari biasanya",
  nadirBergeserLarut: "Titik terendah detak malam bergeser lebih larut",
};

export interface RadarVM {
  tampil: boolean;
  statusKata: string | null; statusKelas: "tenang" | "pantau" | "waspada" | null;
  jumlahSinyal: number | null;
  sinyalAktif: { kunci: string; label: string }[];
  konteksCatatan: string | null;
  catatan: string | null;
  catatanSidikJari: string | null;
  riwayatTotal: number | null;
}

export function radarAnomaliView(block: RadarAnomali | null | undefined): RadarVM {
  const kosong: RadarVM = {
    tampil: false, statusKata: null, statusKelas: null, jumlahSinyal: null,
    sinyalAktif: [], konteksCatatan: null, catatan: null, catatanSidikJari: null, riwayatTotal: null,
  };
  if (!block) return kosong;
  const sinyalAktif = Object.entries(block.sinyal ?? {})
    .filter(([, v]) => v === true)
    .map(([kunci]) => ({ kunci, label: RADAR_SINYAL_LABEL[kunci] ?? kunci }));
  const statusKelas = block.status === "tenang" ? "tenang" : block.status === "pantau" ? "pantau" : block.status === "waspada" ? "waspada" : null;
  return {
    tampil: true,
    statusKata: block.statusLabel ?? null,
    statusKelas,
    jumlahSinyal: block.jumlahSinyalAktif ?? null,
    sinyalAktif,
    konteksCatatan: block.konteks?.catatan ?? null,
    catatan: block.catatan ?? null,
    catatanSidikJari: block.catatanSidikJari ?? null,
    riwayatTotal: block.riwayat28Hari?.totalPeringatan ?? null,
  };
}

export interface KecerdasanLariSesiVM {
  tampil: boolean;
  efTeks: string | null;
  jarakTeks: string | null;
  decouplingKata: string | null; decouplingLabel: string | null; decouplingPersenTeks: string | null;
  cadencePeringatan: string | null;
  sumberSeri: boolean;
  lonjakanTerdeteksi: boolean;
  lonjakanLabel: string | null;
  lonjakanRasioTeks: string | null;
  lonjakanDasarTeks: string | null;
  jumlahLonjakan: number | null;
  jumlahSesi: number | null;
  ringkasanLonjakanTeks: string | null;
}

export function kecerdasanLariSesiView(block: KecerdasanLari | null | undefined, activityId: number | null | undefined): KecerdasanLariSesiVM {
  const kosong: KecerdasanLariSesiVM = {
    tampil: false, efTeks: null, jarakTeks: null, decouplingKata: null,
    decouplingLabel: null, decouplingPersenTeks: null, cadencePeringatan: null, sumberSeri: false,
    lonjakanTerdeteksi: false, lonjakanLabel: null, lonjakanRasioTeks: null, lonjakanDasarTeks: null,
    jumlahLonjakan: null, jumlahSesi: null, ringkasanLonjakanTeks: null,
  };
  if (!block || activityId == null) return kosong;
  const sesi = (block.sesiLari ?? []).find((s) => s.activityId === activityId);
  if (!sesi) return kosong;
  const persen = sesi.decouplingPersen ?? null;
  const decouplingKata = persen == null ? null : persen <= 5 ? "Kecepatan terjaga sampai akhir" : "Melambat di paruh kedua";
  const cl = sesi.cadenceLock ?? null;
  const cadencePeringatan = cl?.kemungkinan === true
    ? (cl.label ?? "Sebagian bacaan detak sesi ini mungkin keliru mengikuti irama langkah (cadence lock), jadi detak bisa terlihat lebih tinggi dari sebenarnya.")
    : null;
  const lj = sesi.lonjakanSesi ?? null;
  const lonjakanTerdeteksi = lj?.terdeteksi === true;
  const lonjakanLabel = lonjakanTerdeteksi ? (lj?.label ?? LONJAKAN_LABEL_PERSIS) : null;
  const jumlahLonjakan = block.jumlahLonjakanSesi != null && Number.isFinite(block.jumlahLonjakanSesi) ? Math.round(block.jumlahLonjakanSesi) : null;
  const jumlahSesi = block.jumlahSesi != null && Number.isFinite(block.jumlahSesi) ? Math.round(block.jumlahSesi) : null;
  const ringkasanLonjakanTeks = jumlahLonjakan != null && jumlahLonjakan > 0
    ? jumlahSesi != null
      ? `${jumlahLonjakan} dari ${jumlahSesi} sesi lari tertandai ${LONJAKAN_LABEL_PERSIS}.`
      : `${jumlahLonjakan} sesi lari tertandai ${LONJAKAN_LABEL_PERSIS}.`
    : null;
  return {
    tampil: true,
    efTeks: sesi.ef != null ? sesi.ef.toLocaleString("id-ID", { maximumFractionDigits: 4 }) : null,
    jarakTeks: sesi.jarakM != null ? `${fmtDes1Id(sesi.jarakM / 1000)} km` : null,
    decouplingKata,
    decouplingLabel: sesi.decouplingLabel ?? null,
    decouplingPersenTeks: persen != null ? `${fmtDes1Id(persen)}%` : null,
    cadencePeringatan,
    sumberSeri: sesi.sumberSeri === true,
    lonjakanTerdeteksi,
    lonjakanLabel,
    lonjakanRasioTeks: lonjakanTerdeteksi && lj?.rasioDariTerpanjang != null ? `${fmtDes1Id(lj.rasioDariTerpanjang)}× dari lari terpanjangmu 30 hari sebelumnya` : null,
    lonjakanDasarTeks: lonjakanTerdeteksi && lj?.terpanjang30HariM != null ? `${fmtDes1Id(lj.terpanjang30HariM / 1000)} km` : null,
    jumlahLonjakan,
    jumlahSesi,
    ringkasanLonjakanTeks,
  };
}

export function lonjakanSesiUntukAktivitas(block: KecerdasanLari | null | undefined, activityId: number | null | undefined): { terdeteksi: boolean; label: string | null } {
  if (!block || activityId == null) return { terdeteksi: false, label: null };
  const sesi = (block.sesiLari ?? []).find((s) => s.activityId === activityId);
  const lj = sesi?.lonjakanSesi ?? null;
  if (lj?.terdeteksi !== true) return { terdeteksi: false, label: null };
  return { terdeteksi: true, label: lj.label ?? LONJAKAN_LABEL_PERSIS };
}

// Kartu prediksi Riegel 10K DIHAPUS dari tampilan (keputusan user
// 2026-12-02 23:03): view-model riegelView & komponen kartunya tidak
// ada lagi di klien maupun server. Blok data kecerdasanLari — termasuk
// field prediksiRiegel10km — tetap diterbitkan pipeline & tersimpan
// apa adanya (penghapusan tampilan saja); bagian Kecerdasan Lari per
// sesi di detail aktivitas TIDAK ikut dihapus. Dikunci tes AG66.
export interface StresResiliensiVM {
  tampil: boolean;
  kelasHari: string | null; alasanHari: string | null;
  hitungan: { label: string; jumlah: number }[];
  lag: { lagLabel: string; metrikLabel: string; arahTeks: string; spearmanTeks: string | null; keyakinanTeks: string | null }[];
  catatanLag: string | null;
  resiliensi: { rentangTeks: string; label: string | null; stresTinggi: number | null; pemulihan: number | null }[];
  catatanResiliensi: string | null;
  decay: { statusTeks: string; alasan: string | null } | null;
}

export function stresResiliensiView(block: StresResiliensi | null | undefined): StresResiliensiVM {
  const kosong: StresResiliensiVM = {
    tampil: false, kelasHari: null, alasanHari: null, hitungan: [], lag: [],
    catatanLag: null, resiliensi: [], catatanResiliensi: null, decay: null,
  };
  if (!block) return kosong;
  const hitunganLabel: [string, string][] = [
    ["fisik", "Hari fisik (latihan berat)"], ["kerja/mental", "Hari kerja/mental (stres tinggi)"],
    ["campuran", "Hari campuran"], ["ringan", "Hari ringan"],
  ];
  const hitungan = hitunganLabel
    .map(([k, label]) => ({ label, jumlah: block.hitungan14Hari?.[k] ?? null }))
    .filter((h): h is { label: string; jumlah: number } => h.jumlah != null);
  const lag = (block.tabelLag ?? [])
    .filter((r) => r.metrikLabel != null)
    .map((r) => ({
      lagLabel: r.lagHari === 1 ? "Esok harinya (H+1)" : r.lagHari === 2 ? "Dua hari sesudahnya (H+2)" : `H+${r.lagHari ?? "—"}`,
      metrikLabel: r.metrikLabel as string,
      arahTeks: r.spearman == null ? "belum terhitung" : r.spearman > 0 ? "cenderung naik sesudah hari berat" : r.spearman < 0 ? "cenderung turun sesudah hari berat" : "hampir tidak berubah",
      spearmanTeks: r.spearman != null ? fmtAngkaAwam(r.spearman) : null,
      keyakinanTeks: r.labelGuardrailAwam ?? labelKeyakinanAwam(r.labelGuardrail),
    }));
  const resiliensi = (block.resiliensi4Minggu ?? []).map((w) => ({
    rentangTeks: w.dari && w.sampai ? `${fmtTanggalId(w.dari)} – ${fmtTanggalId(w.sampai)}` : "—",
    label: w.label ?? null,
    stresTinggi: w.hariStresTinggi ?? null,
    pemulihan: w.hariPemulihan ?? null,
  }));
  const decayBlok = block.stressDecayTime ?? null;
  return {
    tampil: true,
    kelasHari: block.kelasHariTarget ?? null,
    alasanHari: block.alasanHariTarget ?? null,
    hitungan,
    lag,
    catatanLag: block.catatanLag ?? null,
    resiliensi,
    catatanResiliensi: block.catatanResiliensi ?? null,
    decay: decayBlok?.status ? { statusTeks: decayBlok.status, alasan: decayBlok.alasan ?? null } : null,
  };
}

export interface PetaPengaruhTidurVM {
  tampil: boolean; judul: string | null;
  bins: { label: string; nTeks: string; rhrTeks: string | null; hrvTeks: string | null; keyakinanTeks: string | null }[];
  ambangTeks: string | null;
  tahun: { status: string; alasan: string | null } | null;
  catatanBin: string | null; catatan: string | null;
}

export function petaPengaruhTidurView(block: Healthspan | null | undefined): PetaPengaruhTidurVM {
  const kosong: PetaPengaruhTidurVM = {
    tampil: false, judul: null, bins: [], ambangTeks: null, tahun: null, catatanBin: null, catatan: null,
  };
  const peta = block?.petaTebingTidur ?? null;
  if (!block || !peta) return kosong;
  const bins = (peta.bins ?? [])
    .filter((b) => b.label != null)
    .map((b) => ({
      label: b.label as string,
      nTeks: b.n != null ? `dari ${Math.round(b.n)} malam` : "—",
      rhrTeks: b.medianRhrEsok != null ? `${fmtAngkaAwam(b.medianRhrEsok)} kali per menit` : null,
      hrvTeks: b.medianHrvMalamBerikutnya != null ? `${fmtAngkaAwam(b.medianHrvMalamBerikutnya)} ms` : null,
      keyakinanTeks: b.labelKeyakinanTeks ?? labelKeyakinanAwam(b.labelKeyakinan),
    }));
  const amb = peta.ambangTebing ?? null;
  const ambangTeks = amb && (amb.labelBin?.length ?? 0) >= 2 && amb.selisihMedianHrvMs != null
    ? `Perubahan paling terasa antara tidur ${amb.labelBin?.[0]} dan ${amb.labelBin?.[1]}: nilai tengah daya pulih malam berikutnya ${amb.arah === "turun" ? "turun" : "naik"} ${fmtDes1Id(amb.selisihMedianHrvMs)} ms.`
    : null;
  return {
    tampil: true,
    judul: block.judul ?? "Peta pengaruh tidur",
    bins,
    ambangTeks,
    tahun: block.tahunKeTahun?.status ? { status: block.tahunKeTahun.status, alasan: block.tahunKeTahun.alasan ?? null } : null,
    catatanBin: peta.catatanBin ?? null,
    catatan: block.catatan ?? null,
  };
}

export interface RencanaAdaptifVM {
  tampil: boolean;
  hari: { namaHari: string; tanggalTeks: string; fokus: string; kategori: "Olahraga utama" | "Ringan" | "Istirahat"; alasan: string | null }[];
  aturan: string[];
  catatan: string | null; catatanBahasa: string | null;
}

export function rencanaAdaptifView(block: RencanaAdaptif | null | undefined): RencanaAdaptifVM {
  const kosong: RencanaAdaptifVM = { tampil: false, hari: [], aturan: [], catatan: null, catatanBahasa: null };
  if (!block) return kosong;
  const hari = (block.hari ?? [])
    .filter((h) => h.fokus != null && h.namaHari != null)
    .map((h) => ({
      namaHari: h.namaHari as string,
      tanggalTeks: h.tanggal ? fmtTanggalId(h.tanggal) : "",
      fokus: h.fokus as string,
      kategori: (h.batasIntensitas === "istirahat" ? "Istirahat" : (h.fokus as string).startsWith("Olahraga utama") ? "Olahraga utama" : "Ringan") as "Olahraga utama" | "Ringan" | "Istirahat",
      alasan: h.alasan ?? null,
    }));
  return {
    tampil: hari.length > 0,
    hari,
    aturan: block.aturanAktif ?? [],
    catatan: block.catatan ?? null,
    catatanBahasa: block.catatanBahasa ?? null,
  };
}

// Salinan identik konstanta server — HANYA label format PERSIS sebutan
// user (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter, mesin
// laporan v2 D129-G) + catatan. D183-G Bagian 1(d): nama berkas,
// tanggal terbit, dan teks periode TIDAK lagi dicatat beku di sini —
// semuanya datang dari jawaban action getLaporanPdfUnduhan, yang
// menurunkannya dari berkas aktual + data_sampai penunjuk pipeline.
export const LAPORAN_PDF_INFO = {
  format: ["Laporan 7 Hari", "Laporan Sebulan", "Ringkasan Dokter"],
  unduhanDidukung: true,
  berkas: [
    { id: "mingguan", label: "Laporan 7 Hari" },
    { id: "bulanan", label: "Laporan Sebulan" },
    { id: "dokter", label: "Ringkasan Dokter" },
  ],
  catatan: "Laporan dibuat pipeline (report_engine.py) dari basis data kesehatanmu; setiap kali kartu ini dimuat, kesegarannya diperiksa dulu dan laporan dibuat ulang bila data yang lebih baru sudah tersedia.",
} as const;

// ---------- D185-G Bagian 4(a): label "Data sampai" kartu Laporan PDF ----------
// Fungsi MURNI — label diturunkan dari dataSampai/syncId respons action
// getLaporanPdfUnduhan (bukan konstanta): berkas pertama yang membawa
// salah satu nilai dipakai (ketiga format berbagi penunjuk yang sama).
// Tanggal memakai gaya Indonesia yang sama dengan kartu ("4 Des 2026").
// Null jujur bila respons belum ada / tak membawa keduanya — kartu lalu
// tidak menampilkan baris ini sama sekali.
export function labelDataSampaiLaporanPdf(
  data: { berkas?: { dataSampai: string | null; syncId: number | null }[] | null } | null | undefined,
): string | null {
  const baris = data?.berkas?.find((b) => b.dataSampai != null || b.syncId != null);
  if (!baris) return null;
  const tanggal = baris.dataSampai ? fmtTanggalId(baris.dataSampai) : null;
  if (tanggal && baris.syncId != null) return `Data sampai: ${tanggal} · Sinkron #${baris.syncId}`;
  if (tanggal) return `Data sampai: ${tanggal}`;
  if (baris.syncId != null) return `Sinkron #${baris.syncId}`;
  return null;
}

// ---------- D186-G Bagian 1(a): hasil probe runtime hidup ----------
// Bentuk ini adalah KONTRAK TETAP action runLiveRuntimeProbe
// (Diagnostics Supervisor): { ok, ranAt, checks: [{ id, nama, status, detail }] }.
// Bentuk TERSIMPAN di penyimpanan Diagnostik (field liveProbe, server
// libS19 liveProbeShape) memakai field yang sama + `lulus` (true bila
// tidak ada cek FAIL — WARN bukan gagal); `ok`/`lulus` keduanya opsional
// di sisi klien supaya hasil sesi (action) maupun hasil tersimpan
// (getDiagnostics) sama-sama terbaca. Status cek memakai kosakata
// hasil tes ("PASS"/"FAIL"/"WARN"); id cek: db, snapshot, laporan, kontrak,
// backup (D191-G: Cadangan GitHub — hanya PASS/WARN; WARN tidak menggagalkan).
// "Runtime" = aplikasi yang sedang berjalan sekarang (bukan arsip);
// "probe" = pemeriksaan langsung yang dipicu tombol, hasilnya segar.
export interface LiveProbeCheck {
  id: string;
  nama: string;
  status: string;
  detail: string;
}

export interface LiveProbeResult {
  ok?: boolean;
  ranAt: string;
  checks: LiveProbeCheck[];
  lulus?: boolean;
}

// Hitung hasil per kode status kanonis (PASS/WARN/FAIL/SKIP) — dipakai
// label arsip tes Space (hasil tersimpan memakai kode-kode ini).
export function hitungStatusHasil<T extends { status: string }>(
  hasil: readonly T[] | null | undefined,
): { pass: number; warn: number; fail: number; skip: number; total: number } {
  const daftar = hasil ?? [];
  return {
    pass: daftar.filter((r) => r.status === "PASS").length,
    warn: daftar.filter((r) => r.status === "WARN").length,
    fail: daftar.filter((r) => r.status === "FAIL").length,
    skip: daftar.filter((r) => r.status === "SKIP").length,
    total: daftar.length,
  };
}

// Status cek probe dinilai "lolos" bila kodenya PASS (atau kata awam
// "lolos") — kosakata status server belum dikunci selain nama field-nya,
// jadi kedua sebutan diterima; yang lain dihitung perlu perhatian.
export function statusProbeLolos(status: string): boolean {
  const s = status.trim().toLowerCase();
  return s === "pass" || s === "lolos";
}

// Kelas lencana status cek probe — memetakan kode kanonis maupun kata
// awam ke warna yang sama (lolos hijau, perhatian kuning, dilewati abu,
// selain itu merah); status ditampilkan apa adanya, hanya warnanya yang
// dinormalkan.
export function kelasStatusPemeriksaan(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "pass" || s === "lolos") return "bg-[var(--lime)] text-black";
  if (s === "warn" || s === "peringatan" || s === "perhatian") return "bg-[var(--amber)] text-black";
  if (s === "skip" || s === "dilewati") return "bg-[var(--dim)] text-black";
  return "bg-[var(--rose)] text-black";
}

// Ringkasan satu baris hasil probe — dihitung dari checks, bukan ditebak:
// "4 dari 4 pemeriksaan lolos" bila semua lolos, selain itu menyebut
// jumlah yang perlu perhatian.
export function teksRingkasanLiveProbe(
  checks: readonly LiveProbeCheck[] | null | undefined,
): string {
  const daftar = checks ?? [];
  if (daftar.length === 0) return "tidak ada pemeriksaan yang tercatat";
  const lolos = daftar.filter((c) => statusProbeLolos(c.status)).length;
  const perhatian = daftar.length - lolos;
  return perhatian === 0
    ? `${lolos} dari ${daftar.length} pemeriksaan lolos`
    : `${lolos} dari ${daftar.length} pemeriksaan lolos · ${perhatian} perlu perhatian`;
}

// ---------- D186-G Bagian 2(b-i): keterangan tanggal kartu Laporan PDF ----------
// Fungsi MURNI — baris keterangan singkat yang membedakan arti dua
// tanggal di kartu: "Data sampai" (tanggal data terakhir yang dihitung
// dalam laporan) vs "terbitan terakhir" (kapan berkas PDF ini dibuat).
// Tampil hanya bila kartu memang menampilkan salah satu tanggal itu
// (dataSampai/syncId atau tanggalTeks dari respons action) — tanpa
// tanggal yang ditampilkan, keterangan ini tidak ada artinya.
export function keteranganTanggalLaporanPdf(
  data: { tanggalTeks?: string | null; berkas?: { dataSampai: string | null; syncId: number | null }[] | null } | null | undefined,
): string | null {
  if (!data) return null;
  const adaDataSampai = (data.berkas ?? []).some((b) => b.dataSampai != null || b.syncId != null);
  if (!adaDataSampai && !data.tanggalTeks) return null;
  return "“Data sampai” = tanggal data terakhir yang dihitung dalam laporan; “terbitan terakhir” = kapan berkas PDF ini dibuat.";
}

// ---------- D184-G Bagian 4(b): judul + subjudul laci DINAMIS ----------
// Dirakit di viewModels dari NAMA kartu yang benar-benar berada di
// dalam laci saat itu — bukan judul generik kaku. Aturan (D184-G):
// isi 0 -> laci disembunyikan komponen (judul kosong di sini);
// <=3 kartu -> sebutkan SEMUA namanya; >3 kartu -> 3 nama pertama
// + jumlah sisanya. Subjudul selalu memuat daftar ringkas SEMUA
// nama isi, supaya pengguna tahu apa yang terlipat sebelum membuka.
// Judul laci TIDAK PERNAH menyebut Laporan PDF — kartu itu sudah
// berdiri sendiri di permukaan utama Dashboard.
export type JenisLaciKartu = "tenang" | "kalibrasi";

export interface JudulLaciKartu {
  judul: string;
  subjudul: string;
  jumlah: number;
}

const LACI_AWALAN: Record<JenisLaciKartu, string> = {
  tenang: "Kondisi Normal",
  kalibrasi: "Tahap Kalibrasi",
};

export function judulLaciKartu(namaMentah: (string | null | undefined)[], jenis: JenisLaciKartu): JudulLaciKartu {
  const nama: string[] = [];
  for (const n of namaMentah) {
    const t = typeof n === "string" ? n.trim() : "";
    if (t && !nama.includes(t)) nama.push(t);
  }
  if (nama.length === 0) return { judul: "", subjudul: "", jumlah: 0 };
  const awalan = LACI_AWALAN[jenis];
  const gabungSemua = (daftar: string[]): string =>
    daftar.length === 1 ? daftar[0] ?? "" : daftar.length === 2 ? `${daftar[0] ?? ""} & ${daftar[1] ?? ""}` : `${daftar.slice(0, -1).join(", ")} & ${daftar[daftar.length - 1] ?? ""}`;
  const judul = nama.length <= 3
    ? `${awalan}: ${gabungSemua(nama)}`
    : `${awalan}: ${nama.slice(0, 3).join(", ")} +${nama.length - 3} lainnya`;
  const subjudul = jenis === "kalibrasi"
    ? `Isi laci: ${nama.join(", ")} — masih mengumpulkan data, jadi belum memberi penilaian.`
    : `Isi laci: ${nama.join(", ")}.`;
  return { judul, subjudul, jumlah: nama.length };
}

// ---------- Gelombang agen ke-10 (D89-G..D92-G): Analisis sesudah olahraga ----------
// Salinan identik view-model di server (actions.ts — di sana dibuktikan
// tes AG43/AG44/AG45; fmtDesimal1Id server = fmtDes1Id di sini, perilaku
// sama). Narasi, alasanStatus, dan kutipan pola diteruskan APA ADANYA
// dari blok pipeline; fakta null tidak pernah dirender sebagai angka.
// SATU pengecualian tampilan (overhaul 2026-12-02, usulan 5a dokumen
// DESAIN_GLASS_OLED): tanggal mentah ISO di dalam KUTIPAN POLA tampil
// dalam format lokal "24 Nov 2026" lewat formatTanggalDalamTeks —
// berlaku pada daftar kutipan pola DAN pada narasi, karena narasi
// data nyata menyematkan kalimat kutipan pola yang sama di dalamnya
// (terbukti pada tangkapan probe detail aktivitas 10 Nov: "contoh
// tanggal: 2026-11-24, …"). Tanggal & makna sama, hanya cara
// menulisnya; selain tanggal, narasi tetap kata per kata.
export const BULAN_SINGKAT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatTanggalDalamTeks(teks: string): string {
  return teks.replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, (_m, y: string, mo: string, d: string) => `${Number(d)} ${BULAN_SINGKAT_ID[Number(mo) - 1] ?? ""} ${y}`);
}

export type AnalisisBlok = NonNullable<Dash["analisisPascaOlahraga"]>;

export type AnalisisAktivitas = AnalisisBlok["perAktivitas"][string];

export const ANALISIS_BELUM_CUKUP_TEKS = "Data aktivitas ini belum cukup untuk dianalisis.";

export const ANALISIS_MECHANISME_TEKS = "Analisis ini dihitung dari data yang tercatat dan diperbarui setiap kali sinkron manual dijalankan.";

export interface AnalisisBarisVM { label: string; value: string }

export interface AnalisisAktivitasVM {
  tampil: boolean;
  status: string | null;
  belumCukup: boolean;
  kalimatBelumCukup: string | null;
  narasi: string | null;
  alasanStatus: string[];
  intensitasLabel: string | null;
  intensitasKonteks: string | null;
  perbandinganTeks: string | null;
  malamTeks: string | null;
  ringkasanBaris: AnalisisBarisVM[];
  perbandinganBaris: AnalisisBarisVM[];
  rekorTeks: string[];
  zonaBaris: { label: string; persenTeks: string }[];
  zonaCatatan: string | null;
  esokBaris: AnalisisBarisVM[];
  pola: { id: string; kutipan: string }[];
  mekanismeTeks: string;
}
