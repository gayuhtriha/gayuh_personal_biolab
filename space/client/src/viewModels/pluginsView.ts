// WP-9 (D179-G): view model MURNI untuk tujuh kartu plugin
// FP-01..FP-07 (kontrak FeaturePlugin pipeline). Klien TIDAK
// menghitung rumus fisiologi apa pun (R-DEV-01): semua angka
// yang tampil disalin apa adanya dari blok snapshot; fungsi di
// sini hanya memformat (koma desimal Indonesia) dan memilih
// baris yang ditampilkan. Tiga keadaan jujur:
// - blok ABSEN (snapshot lama, mis. #71) -> keadaan "absen":
//   kartu tampil sebagai "belum tersedia", TANPA angka.
// - blok kalibrasi_data -> keadaan "kalibrasi": penghitung
//   terkumpul/syaratMinimum ditampilkan apa adanya.
// - blok aktif -> keadaan "aktif": ringkasan 1 baris pipeline
//   + baris angka dari blok.

export type PluginKey =
  | "keteraturanSirkadian"
  | "kecerdasanIntermiten"
  | "efisiensiTermalAqi"
  | "simulatorKeputusan"
  | "eksperimenMandiri"
  | "detektorOverreaching"
  | "trajektoriKlinisMcu";

export type KeadaanPlugin = "aktif" | "kalibrasi" | "absen";
export type PerhatianPlugin = "tinggi" | "pantau" | "tenang" | null;

export interface BarisKartuPlugin {
  label: string;
  nilai: string;
}

export interface SelSimulatorView {
  bebanKunci: string;
  tidurJam: number;
  tsbBesok: string;
  acwrBesok: string;
  batasKesiapan: string;
  zonaKesiapan: string;
}

export interface KartuPluginModel {
  kode: string;
  kunci: PluginKey;
  judul: string;
  keadaan: KeadaanPlugin;
  perhatian: PerhatianPlugin;
  ringkasan: string;
  penghitung: string | null;
  baris: BarisKartuPlugin[];
  // Khusus FP-04 (simulator): matriks interaktif dari blok.
  labelWajib: string | null;
  pilihanBeban: { kunci: string; label: string }[];
  skenarioTidur: number[];
  matriks: SelSimulatorView[];
}

type Rec = Record<string, unknown>;

const META: { kunci: PluginKey; kode: string; judul: string; satuanTerkumpul: string }[] = [
  { kunci: "keteraturanSirkadian", kode: "FP-01", judul: "Keteraturan Jam Tidur", satuanTerkumpul: "malam tercatat" },
  { kunci: "kecerdasanIntermiten", kode: "FP-02", judul: "Pemulihan Sesudah Olahraga Berat Sesekali", satuanTerkumpul: "sesi relevan" },
  { kunci: "efisiensiTermalAqi", kode: "FP-03", judul: "Pengaruh Panas & Udara ke Olahraga", satuanTerkumpul: "sesi luar ruang" },
  { kunci: "simulatorKeputusan", kode: "FP-04", judul: "Simulator Keputusan Latihan", satuanTerkumpul: "hari beban" },
  { kunci: "eksperimenMandiri", kode: "FP-05", judul: "Uji Coba Mandiri (N=1)", satuanTerkumpul: "uji aktif" },
  { kunci: "detektorOverreaching", kode: "FP-06", judul: "Detektor Latihan Berlebih", satuanTerkumpul: "malam tercatat" },
  { kunci: "trajektoriKlinisMcu", kode: "FP-07", judul: "Perjalanan Hasil Pemeriksaan (MCU)", satuanTerkumpul: "pemeriksaan" },
];

function rec(v: unknown): Rec {
  return v != null && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {};
}

function angka(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function teks(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

/** Format angka Indonesia (koma desimal) — murni pemformatan. */
export function fmtPlugin(v: unknown, maksDesimal = 1): string {
  const n = angka(v);
  if (n == null) return "—";
  return n.toLocaleString("id-ID", { maximumFractionDigits: maksDesimal, minimumFractionDigits: 0 });
}

function fmtTanda(v: unknown, maksDesimal = 1): string {
  const n = angka(v);
  if (n == null) return "—";
  const s = fmtPlugin(Math.abs(n), maksDesimal);
  return n > 0 ? `+${s}` : n < 0 ? `-${s}` : s;
}

function baris(label: string, nilai: string | null): BarisKartuPlugin[] {
  return nilai ? [{ label, nilai }] : [];
}

function barisAngka(label: string, v: unknown, satuan: string, maksDesimal = 1): BarisKartuPlugin[] {
  return angka(v) == null ? [] : [{ label, nilai: `${fmtPlugin(v, maksDesimal)}${satuan}` }];
}

function barisFp01(data: Rec): BarisKartuPlugin[] {
  return [
    ...barisAngka("Keteraturan tidur 14 hari (SRI)", data.sri14Hari, ""),
    ...barisAngka("Keteraturan tidur 28 hari (SRI)", data.sri28Hari, ""),
    ...baris("Titik tengah tidur biasanya", teks(data.titikTengahTidurTeks)),
    ...barisAngka("Geser jam tidur hari bebas vs hari kerja", data.socialJetlagMenit, " menit"),
    ...barisAngka("Pasangan malam berurutan yang dinilai (14 hari)", data.jumlahPasangan14Hari, "", 0),
  ];
}

function barisFp02(data: Rec): BarisKartuPlugin[] {
  const sesi = rec(data.sesiTerakhir);
  const jendela = rec(data.ringkasanJendela);
  const namaSesi = teks(sesi.nama);
  return [
    ...baris("Sesi terakhir yang dinilai", namaSesi),
    ...barisAngka("Jeda pendinginan detak sesudah sesi itu", sesi.lagPendinginanJam, " jam"),
    ...baris("Catatan pendinginan", teks(data.catatanCooldown)),
    ...barisAngka("Detak turun pada menit pertama sesudah berhenti", sesi.hrr, " bpm", 0),
    ...barisAngka("Nilai tengah jeda pendinginan semua sesi", jendela.medianLagPendinginanJam, " jam"),
    ...barisAngka("Sesi relevan yang dinilai", jendela.jumlahSesiRelevan, "", 0),
  ];
}

function barisFp03(data: Rec): BarisKartuPlugin[] {
  const sesi = rec(data.sesiTerakhir);
  const cuaca = rec(sesi.cuaca);
  return [
    ...baris("Keadaan koreksi cuaca", teks(data.statusKoreksi)),
    ...barisAngka("Indeks panas sesi terakhir", sesi.heatIndexC, " °C"),
    ...barisAngka("Faktor efisiensi terkoreksi cuaca", sesi.efTerkoreksiCuaca, "", 2),
    ...barisAngka("Penalti relatif karena cuaca", sesi.penaltiRelatifPersen, "%"),
    ...barisAngka("Polusi partikel halus (PM2.5) saat sesi", cuaca.pm25, " µg/m³", 0),
    ...barisAngka("Sesi luar ruang yang dinilai", data.jumlahSesiLuarRuang, "", 0),
  ];
}

function barisFp05(data: Rec): BarisKartuPlugin[] {
  const out: BarisKartuPlugin[] = [
    ...barisAngka("Uji yang sedang berjalan", data.jumlahUjiAktif, "", 0),
  ];
  const uji = Array.isArray(data.ujiAktif) ? rec(data.ujiAktif[0]) : {};
  if (teks(uji.nama)) {
    const nilai = rec(uji.penilaian);
    out.push(...baris("Uji berjalan", teks(uji.nama)));
    out.push(...baris("Yang diuji", teks(uji.variabelPerlakuan)));
    if (angka(nilai.hariPatuh) != null && angka(nilai.syaratHariPatuh) != null) {
      out.push({ label: "Hari patuh tercatat", nilai: `${fmtPlugin(nilai.hariPatuh, 0)} dari ${fmtPlugin(nilai.syaratHariPatuh, 0)} hari yang dibutuhkan` });
    }
    out.push(...baris("Status penilaian", teks(nilai.status)));
  }
  out.push(...baris("Aturan anti-intip", teks(data.antiIntip)));
  return out;
}

function barisFp06(data: Rec): BarisKartuPlugin[] {
  const syarat = rec(data.syarat);
  const beban = rec(syarat.bebanAkutTinggi);
  const hrv = rec(syarat.hrvTampakNormal);
  const cv = rec(syarat.cvMenyempitTajam);
  const persepsi = rec(data.persepsi);
  return [
    { label: "Sinyal kejenuhan parasimpatik", nilai: data.sinyalSaturasiParasimpatik === true ? "menyala" : "tidak menyala" },
    ...barisAngka("Syarat terpenuhi", data.jumlahSyaratTerpenuhi, " dari 3", 0),
    ...barisAngka("Rasio beban akut dibanding kronis (ACWR)", beban.acwrEwma, "", 2),
    ...barisAngka("Jarak HRV dari kebiasaanmu (skala z)", hrv.zHrv, "", 2),
    ...barisAngka("Jarak keragaman HRV dari kebiasaanmu (skala z)", cv.zCv, "", 2),
    ...baris("Catatan perasaan yang terisi", teks(persepsi.penghitungTeks)),
  ];
}

function barisFp07(data: Rec): BarisKartuPlugin[] {
  const out: BarisKartuPlugin[] = [
    ...barisAngka("Pemeriksaan yang tercatat", data.jumlahPemeriksaan, "", 0),
  ];
  const delta = Array.isArray(data.deltaLongitudinal) ? data.deltaLongitudinal : [];
  for (const d0 of delta.slice(0, 6)) {
    const d = rec(d0);
    const nama = teks(d.parameter);
    if (!nama || angka(d.deltaBiomarker) == null) continue;
    const satuan = teks(d.satuan) ?? "";
    out.push({
      label: `Perubahan ${nama} (${teks(d.dariTanggal) ?? "?"} → ${teks(d.keTanggal) ?? "?"})`,
      nilai: `${fmtPlugin(d.nilaiPertama, 2)} → ${fmtPlugin(d.nilaiTerakhir, 2)} ${satuan} (${fmtTanda(d.deltaBiomarker, 2)})`,
    });
  }
  return out;
}

function matriksFp04(data: Rec): { pilihanBeban: { kunci: string; label: string }[]; skenarioTidur: number[]; matriks: SelSimulatorView[] } {
  const pilihanBeban = (Array.isArray(data.pilihanBeban) ? data.pilihanBeban : []).map((p0) => {
    const p = rec(p0);
    return { kunci: teks(p.kunci) ?? "", label: teks(p.label) ?? "" };
  }).filter((p) => p.kunci && p.label);
  const skenarioTidur = (Array.isArray(data.skenarioTidurJam) ? data.skenarioTidurJam : [])
    .map((v) => angka(v)).filter((v): v is number => v != null);
  const matriks: SelSimulatorView[] = [];
  for (const sel0 of Array.isArray(data.matriks) ? data.matriks : []) {
    const sel = rec(sel0);
    const bebanKunci = teks(sel.beban);
    const tidurJam = angka(sel.tidurMalamIniJam);
    if (!bebanKunci || tidurJam == null) continue;
    matriks.push({
      bebanKunci,
      tidurJam,
      tsbBesok: fmtPlugin(sel.tsbBesok),
      acwrBesok: fmtPlugin(sel.acwrEwmaBesok, 2),
      batasKesiapan: fmtPlugin(sel.batasKesiapanBesok),
      zonaKesiapan: teks(sel.zonaKesiapanBesok) ?? "—",
    });
  }
  return { pilihanBeban, skenarioTidur, matriks };
}

/** Satu blok plugin -> model kartu. Blok tak dikenal/absen
 * diperlakukan sebagai keadaan absen yang jujur. */
export function kartuPlugin(kunci: PluginKey, blok: unknown): KartuPluginModel {
  const meta = META.find((m) => m.kunci === kunci)!;
  const dasar: KartuPluginModel = {
    kode: meta.kode, kunci, judul: meta.judul, keadaan: "absen", perhatian: null,
    ringkasan: "", penghitung: null, baris: [], labelWajib: null,
    pilihanBeban: [], skenarioTidur: [], matriks: [],
  };
  const b = rec(blok);
  if (!Object.keys(b).length) {
    return {
      ...dasar,
      ringkasan: "Belum tersedia — bagian ini belum terbit pada data tersimpan terakhir. Kartu akan terisi otomatis sesudah sinkron berikutnya; belum ada angka yang bisa ditampilkan sebelum datanya benar-benar ada.",
    };
  }
  const data = rec(b.data);
  if (b.status === "kalibrasi_data" || b.data == null) {
    const t = angka(b.terkumpul);
    const s = angka(b.syaratMinimum);
    return {
      ...dasar,
      keadaan: "kalibrasi",
      penghitung: t != null && s != null ? `Data terkumpul ${fmtPlugin(t, 0)} dari ${fmtPlugin(s, 0)} ${meta.satuanTerkumpul}` : null,
      ringkasan: "Sedang mengumpulkan data — angka tampil sesudah jumlah data minimum terpenuhi, agar tidak menebak dari data yang terlalu sedikit.",
    };
  }
  const perhatianRaw = teks(b.attentionLevel);
  const perhatian: PerhatianPlugin = perhatianRaw === "tinggi" || perhatianRaw === "pantau" || perhatianRaw === "tenang" ? perhatianRaw : null;
  const model: KartuPluginModel = {
    ...dasar,
    keadaan: "aktif",
    perhatian,
    ringkasan: teks(b.ringkasan1Baris) ?? "Data bagian ini sudah tersedia.",
  };
  if (kunci === "keteraturanSirkadian") model.baris = barisFp01(data);
  else if (kunci === "kecerdasanIntermiten") model.baris = barisFp02(data);
  else if (kunci === "efisiensiTermalAqi") model.baris = barisFp03(data);
  else if (kunci === "simulatorKeputusan") {
    const m = matriksFp04(data);
    model.pilihanBeban = m.pilihanBeban;
    model.skenarioTidur = m.skenarioTidur;
    model.matriks = m.matriks;
    model.labelWajib = teks(data.labelWajib);
  } else if (kunci === "eksperimenMandiri") model.baris = barisFp05(data);
  else if (kunci === "detektorOverreaching") model.baris = barisFp06(data);
  else if (kunci === "trajektoriKlinisMcu") model.baris = barisFp07(data);
  return model;
}

/** Ketujuh model kartu dari sumber dashboard (urutan FP-01..07). */
export function semuaKartuPlugin(sumber: Partial<Record<PluginKey, unknown>>): KartuPluginModel[] {
  return META.map((m) => kartuPlugin(m.kunci, sumber[m.kunci]));
}

/** Bagi kartu untuk ExceptionDrivenLayout: perhatian
 * "tinggi"/"pantau" -> Kotak Sinyal Aktif; sisanya (tenang,
 * kalibrasi, absen) -> Laci Kartu Tenang. D184-G Bagian 4(b):
 * `tenang` dipertahankan APA ADANYA (kompatibilitas tes WP-9:
 * 6 kartu pada fixture lengkap) dan ditambah dua pecahan yang
 * mengisi kedua laci dinamis — `tenangAktif` (aktif & perhatian
 * tenang -> laci Kondisi Normal) dan `kalibrasi` (keadaan
 * kalibrasi/absen, datanya belum terbit -> laci Tahap Kalibrasi).
 * Invarian: tenang = tenangAktif + kalibrasi (tidak ada kartu
 * yang hilang atau ganda). */
export function bagiKartuPlugin(models: KartuPluginModel[]): { aktif: KartuPluginModel[]; tenang: KartuPluginModel[]; tenangAktif: KartuPluginModel[]; kalibrasi: KartuPluginModel[] } {
  const aktif = models.filter((m) => m.keadaan === "aktif" && (m.perhatian === "tinggi" || m.perhatian === "pantau"));
  const tenang = models.filter((m) => !aktif.includes(m));
  const tenangAktif = tenang.filter((m) => m.keadaan === "aktif" && m.perhatian === "tenang");
  const kalibrasi = tenang.filter((m) => m.keadaan === "kalibrasi" || m.keadaan === "absen");
  return { aktif, tenang, tenangAktif, kalibrasi };
}

/** Satu baris sinyal utama untuk Widget "Garmin Hari Ini":
 * ringkasan plugin ber-perhatian tertinggi yang datanya ADA.
 * Null bila tidak ada sinyal aktif (baris absen jujur). */
export function sinyalUtamaPlugin(models: KartuPluginModel[]): string | null {
  const peringkat = (m: KartuPluginModel): number => (m.perhatian === "tinggi" ? 0 : m.perhatian === "pantau" ? 1 : 2);
  const kandidat = models
    .filter((m) => m.keadaan === "aktif" && (m.perhatian === "tinggi" || m.perhatian === "pantau"))
    .sort((a, b) => peringkat(a) - peringkat(b));
  const utama = kandidat[0];
  return utama ? `${utama.kode} · ${utama.judul}: ${utama.ringkasan}` : null;
}
