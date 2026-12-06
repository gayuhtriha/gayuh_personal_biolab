// Lapisan bentuk zod & konstanta skema (WP-5) — potongan 3 dari 5;
// urutan monolit asal dipertahankan agar evaluasi modul bebas siklus.
import { z } from "@hatch/space-sdk";
import type { BebanLatihan, BriefMalam, Kesiapan, KonteksHidup, PelatihTidur } from "./libS06";
import type { Healthspan, KecerdasanLari, RadarAnomali, RencanaAdaptif, StresResiliensi } from "./libS07";
import type { AnalisisPascaOlahraga, HrMalam, KartuHarian, KerataanMinggu, PetaPanasDetakJam, PitaHrv, PolaWawasan } from "./libS05";
import { numNO, strNO } from "./leafPart1";

export const polaWawasanPolaShape = z.object({
  id: z.string(),
  label: strNO,
  kalimat: strNO,
  kutipan: strNO,
  kekuatan: numNO,
  sk95: z.array(z.number()).nullable().optional(),
  pFdr: numNO,
  jumlahPasangan: numNO,
  asal: strNO,
});
export const polaWawasanShape = z.object({
  versi: numNO,
  sumber: strNO,
  jumlahDiuji: numNO,
  jumlahTerbit: numNO,
  jumlahDitahan: numNO,
  penegakanGerbang: z.object({
    jumlahDitahanGerbang: numNO,
    jumlahDitahanAmbangLama: numNO,
    jumlahBelumDiperiksa: numNO,
    idDitahanGerbang: z.array(z.string()).nullable().optional(),
    idDitahanAmbangLama: z.array(z.string()).nullable().optional(),
    idBelumDiperiksa: z.array(z.string()).nullable().optional(),
  }).nullable().optional(),
  pola: z.array(polaWawasanPolaShape),
});
export const polaWawasanLenient = z.unknown().transform((v): PolaWawasan | null => {
  if (v == null) return null;
  const p = polaWawasanShape.safeParse(v);
  return p.success ? p.data : null;
});
export const pitaHrvJendelaShape = z.object({
  mulai: strNO, selesai: strNO, hari: numNO, malamValid: numNO, malamMinimum: numNO,
});
export const pitaHrvShape = z.object({
  versi: numNO,
  target: strNO,
  statusData: strNO,
  alasan: strNO,
  jendelaGulir: pitaHrvJendelaShape.nullable().optional(),
  baseline: pitaHrvJendelaShape.nullable().optional(),
  lnRmssd7Hari: numNO,
  rmssdGulirMs: numNO,
  cv7HariPersen: numNO,
  baselineLn: numNO,
  sdBaselineLn: numNO,
  swcLn: numNO,
  pitaBawahLn: numNO,
  pitaAtasLn: numNO,
  pitaBawahMs: numNO,
  pitaAtasMs: numNO,
  posisi: strNO,
  label: strNO,
  hrvMalamTerakhir: z.object({ tanggal: strNO, hrvMs: numNO }).nullable().optional(),
  catatan: strNO,
  metode: strNO,
});
export const pitaHrvLenient = z.unknown().transform((v): PitaHrv | null => {
  if (v == null) return null;
  const p = pitaHrvShape.safeParse(v);
  return p.success ? p.data : null;
});
// D189-G Bagian 3b (Frontend QA): blok petaPanasDetakJam (skema v10) —
// matriks nilai tengah detak jantung 7 hari (Sen–Min) x 24 jam dari
// modul pipeline peta_panas_detak.py. Bentuk PERSIS blok final
// Computation (MSG-GBG-20261206-001): tiap lensa membawa medianBpm
// (angka 1 desimal atau null bila tanpa sampel) + jumlahSampel (int)
// + ringkasan; hanya lensa30Hari yang membawa jendelaDari/jendelaSampai;
// ambangSkalaBpm di tingkat blok. Lenient seperti blok lain: bentuk
// rusak -> null (dianggap snapshot tanpa blok ini), bukan menggagalkan
// seluruh snapshot.
export const petaPanasSlotShape = z.object({
  hari: z.string(),
  jam: z.number(),
  medianBpm: z.number(),
});
export const petaPanasRingkasanShape = z.object({
  totalTitik: z.number(),
  slotTenang: petaPanasSlotShape.nullable().optional(),
  slotAktif: petaPanasSlotShape.nullable().optional(),
});
const petaPanasMatriksBpmShape = z.array(z.array(z.number().nullable()));
const petaPanasMatriksSampelShape = z.array(z.array(z.number()));
export const petaPanasLensaShape = z.object({
  medianBpm: petaPanasMatriksBpmShape,
  jumlahSampel: petaPanasMatriksSampelShape,
  ringkasan: petaPanasRingkasanShape.nullable().optional(),
});
export const petaPanasLensa30Shape = z.object({
  jendelaDari: strNO,
  jendelaSampai: strNO,
  medianBpm: petaPanasMatriksBpmShape,
  jumlahSampel: petaPanasMatriksSampelShape,
  ringkasan: petaPanasRingkasanShape.nullable().optional(),
});
export const petaPanasDetakJamShape = z.object({
  lensa30Hari: petaPanasLensa30Shape.nullable().optional(),
  lensaSeluruhRiwayat: petaPanasLensaShape.nullable().optional(),
  ambangSkalaBpm: z.array(z.number()),
});
export const petaPanasDetakJamLenient = z.unknown().transform((v): PetaPanasDetakJam | null => {
  if (v == null) return null;
  const p = petaPanasDetakJamShape.safeParse(v);
  return p.success ? p.data : null;
});
export const hrMalamShape = z.object({
  versi: numNO,
  target: strNO,
  statusData: strNO,
  alasan: strNO,
  gerbang: z.object({
    minTitik: numNO, minCakupanPersen: numNO, gapMaksMenit: numNO, aturan: strNO,
  }).nullable().optional(),
  malamTarget: z.object({
    tanggal: strNO, medianBpm: numNO, minimumBergulirBpm: numNO,
    nTitik: numNO, cakupanPersen: numNO, gapMaksMenit: numNO,
    jendelaMulai: strNO, jendelaSelesai: strNO,
  }).nullable().optional(),
  baseline: z.object({
    hari: numNO, malamValid: numNO, malamMinimum: numNO,
    medianBpm: numNO, sdRobustBpm: numNO,
  }).nullable().optional(),
  selisihMedianBpm: numNO,
  posisi: strNO,
  label: strNO,
  catatan: strNO,
  metode: strNO,
});
export const hrMalamLenient = z.unknown().transform((v): HrMalam | null => {
  if (v == null) return null;
  const p = hrMalamShape.safeParse(v);
  return p.success ? p.data : null;
});
export const kerataanMingguShape = z.object({
  versi: numNO,
  target: strNO,
  statusData: strNO,
  alasan: strNO,
  jendela: z.object({ mulai: strNO, selesai: strNO, hari: numNO }).nullable().optional(),
  rataRataTrimpHarian: numNO,
  sdTrimpHarian: numNO,
  kerataan: numNO,
  persentilPribadi: numNO,
  nMingguRiwayat: numNO,
  label: strNO,
  catatan: strNO,
  metode: strNO,
});
export const kerataanMingguLenient = z.unknown().transform((v): KerataanMinggu | null => {
  if (v == null) return null;
  const p = kerataanMingguShape.safeParse(v);
  return p.success ? p.data : null;
});
export const analisisRingkasanShape = z.object({
  durasiMenit: numNO, jarakKm: numNO, detakRata: numNO, detakMaks: numNO,
  kalori: numNO, naikElevasiM: numNO, beban: numNO, paceMenitKm: numNO,
});
export const analisisIntensitasShape = z.object({
  beban: numNO, nilaiTengahSemua: numNO, rasioSemua: numNO,
  nilaiTengahSejenis: numNO, rasioSejenis: numNO,
  labelSemua: strNO, labelSejenis: strNO,
});
export const analisisPerbandinganShape = z.object({
  jumlahSebelumnya: numNO, nilaiTengahDurasiMenit: numNO, nilaiTengahBeban: numNO,
  nilaiTengahDetakRata: numNO, selisihDurasiPersen: numNO,
  rekorDurasi: z.boolean().nullable().optional(),
  rekorBeban: z.boolean().nullable().optional(),
  pertamaSejenis: z.boolean().nullable().optional(),
});
export const analisisZonaDetakShape = z.object({
  jumlahTitik: numNO,
  zona: z.array(z.object({ label: strNO, persen: numNO })),
  zonaDominan: strNO, persenDominan: numNO,
});
export const analisisMalamBerikutShape = z.object({
  tanggal: strNO, tidurJam: numNO, hrv: numNO, skorTidur: numNO,
});
export const analisisEsokHariShape = z.object({
  tanggal: strNO, detakIstirahat: numNO, bbTertinggi: numNO, bbTerisi: numNO,
});
export const analisisAktivitasShape = z.object({
  id: z.number(),
  nama: strNO, jenis: strNO, kategori: strNO, kategoriLabel: strNO,
  tanggal: strNO, jamMulai: strNO, sumberData: strNO,
  status: z.enum(["lengkap", "sebagian", "belumCukup"]).nullable().optional(),
  alasanStatus: z.array(z.string()).nullable().optional(),
  fakta: z.object({
    konteks: z.object({ hari: numNO, bulan: numNO, tahun: numNO, jam: numNO, menit: numNO }).nullable().optional(),
    ringkasan: analisisRingkasanShape.nullable().optional(),
    intensitas: analisisIntensitasShape.nullable().optional(),
    perbandinganSejenis: analisisPerbandinganShape.nullable().optional(),
    zonaDetak: analisisZonaDetakShape.nullable().optional(),
    malamBerikut: analisisMalamBerikutShape.nullable().optional(),
    esokHari: analisisEsokHariShape.nullable().optional(),
  }).nullable().optional(),
  polaRujukan: z.array(z.object({ id: z.string(), kutipan: z.string() })).nullable().optional(),
  narasi: strNO,
});
export const analisisPascaOlahragaShape = z.object({
  versi: numNO, sumber: strNO, mekanisme: strNO, aturanPakai: strNO,
  penanda: z.object({
    versi: numNO, asOf: strNO,
    aktivitasIds: z.array(z.number()),
    hariTerpindaiSampai: strNO,
    peristiwaKunci: z.array(z.string()),
  }).nullable().optional(),
  ringkasan: z.object({
    jumlahAktivitas: numNO, lengkap: numNO, sebagian: numNO, belumCukup: numNO,
  }).nullable().optional(),
  perAktivitas: z.record(z.string(), analisisAktivitasShape),
  peristiwa: z.object({
    jumlahTotal: numNO,
    perJenis: z.record(z.string(), z.object({
      jumlah: numNO,
      terbaru: z.array(z.unknown()).nullable().optional(),
    })).nullable().optional(),
    catatanKejujuran: strNO,
  }).nullable().optional(),
});
export const analisisPascaOlahragaLenient = z.unknown().transform((v): AnalisisPascaOlahraga | null => {
  if (v == null) return null;
  const p = analisisPascaOlahragaShape.safeParse(v);
  return p.success ? p.data : null;
});
export const kartuHarianBarisShape = z.object({
  id: z.string(),
  teks: z.string(),
  labelSumber: z.string(),
  alasanSatuKalimat: strNO,
  angkaKunci: z.record(z.string(), z.unknown()).nullable().optional(),
  hariBerurutan: numNO,
});
export const kartuHarianSoreShape = z.object({
  tersedia: z.boolean().nullable().optional(),
  id: strNO,
  targetTidurJam: strNO,
  jamKopiTerakhir: strNO,
  labelSumber: strNO,
  teks: strNO,
  alasanSatuKalimat: strNO,
  angkaKunci: z.record(z.string(), z.unknown()).nullable().optional(),
});
export const kartuHarianCuacaShape = z.object({
  status: strNO,
  teks: strNO,
  labelSumber: strNO,
  atribusi: strNO,
  pola: z.array(z.record(z.string(), z.unknown())).nullable().optional(),
});
export const kartuHarianShape = z.object({
  versi: numNO,
  tanggal: strNO,
  judul: strNO,
  sumber: strNO,
  pagi: z.array(kartuHarianBarisShape).nullable().optional(),
  pagiKosong: z.boolean().nullable().optional(),
  alasanPagiKosong: strNO,
  ditekanFrekuensi: z.array(z.record(z.string(), z.unknown())).nullable().optional(),
  maksPagi: numNO,
  sore: kartuHarianSoreShape.nullable().optional(),
  konteksCuaca: kartuHarianCuacaShape.nullable().optional(),
  catatan: strNO,
});

// Parse LENIENT (pola analisisPascaOlahraga): blok rusak/absen → null
// (snapshot sebelum Gelombang Cuaca → kartu tidak dirender sama sekali).
export const kartuHarianLenient = z.unknown().transform((v): KartuHarian | null => {
  if (v == null) return null;
  const p = kartuHarianShape.safeParse(v);
  return p.success ? p.data : null;
});
export const answerTimingShape = z.object({
  v: z.literal(1),
  tanyaPada: z.string(),
  mode: z.string(),
  sumberKonteks: z.enum(["chat_context", "snapshot-cadangan"]),
  konteksByte: z.number(),
  konteksTokenPerkiraan: z.number(),
  lapis3Dipakai: z.boolean(),
  tahapMs: z.object({
    ruteDanKonteks: z.number(),
    tungguModel: z.number(),
    pemeriksaanAngka: z.number(),
    totalSampaiTampil: z.number(),
  }),
  cekRingkasan: z.object({
    diperiksa: z.number(),
    cocok: z.number(),
    dikoreksi: z.number(),
    diblokir: z.number(),
    takTertelusur: z.number(),
  }),
  jejakByte: z.number(),
});
export const chatContextStoredShape = z.object({
  versi: z.unknown().optional(),
  asOf: z.string().nullable().optional(),
  generatedForDate: z.unknown().optional(),
  anggaranToken: z.number().nullable().optional(),
  perkiraanToken: z.number().nullable().optional(),
  aturanPakai: z.string().nullable().optional(),
  hariIni: z.unknown().optional(),
  ringkasan14Hari: z.unknown().optional(),
  indeksHarian: z.string().nullable().optional(),
  aktivitasTerakhir: z.string().nullable().optional(),
  patokanKebiasaan: z.unknown().optional(),
  agregatBulanan: z.unknown().optional(),
  rekor: z.unknown().optional(),
  wawasanTerbit: z.unknown().optional(),
  fiturRingkas: z.unknown().optional(),
  penghubungKejadian: z.unknown().optional(),
  jembatanLapisan3: z.unknown().optional(),
  pagarInti: z.unknown().optional(),
  petaSitasi: z.unknown().optional(),
});
export const boolNO = z.boolean().nullable().optional();
export const kesiapanKomponenShape = z.object({
  skor: numNO, z: numNO, nilai: numNO, baseline: numNO, n: numNO,
  aktualJam: numNO, kebutuhanJam: numNO, penaltiUtangPoin: numNO,
  utang7HariJam: numNO, acwr: numNO,
});
export const kesiapanShape = z.object({
  tanggal: strNO,
  skor: numNO,
  zona: strNO,
  status: strNO,
  komponenHilang: z.array(z.string()).nullable().optional(),
  komponen: z.object({
    hrv: kesiapanKomponenShape.nullable().optional(),
    rhr: kesiapanKomponenShape.nullable().optional(),
    respirasi: kesiapanKomponenShape.nullable().optional(),
    tidur: kesiapanKomponenShape.nullable().optional(),
    beban: kesiapanKomponenShape.nullable().optional(),
  }).nullable().optional(),
  bobotDipakai: z.record(z.string(), z.number()).nullable().optional(),
  respirasiDialihkanKeHrv: boolNO,
  batasMaks: z.object({ aktif: boolNO, alasan: strNO, jenis: strNO, ambangTidurJam: numNO, kebutuhanDasarJam: numNO }).nullable().optional(),
  // SI-19(c) (D142-G): sebab zona Merah dari pipeline — membedakan
  // "Merah karena batas tidur" / batas HRV dari merah karena skor
  // rendah. Blok lama tanpa field ini tetap sah (tampilan seperti
  // sebelumnya, tanpa label sebab).
  sebabZona: strNO,
  labelSebabZona: strNO,
  alasan: strNO,
  arahAktivitas: strNO,
  ditahanSakit: z.record(z.string(), z.unknown()).nullable().optional(),
  labelKeyakinan: strNO,
  catatan: strNO,
});
export const kesiapanLenient = z.unknown().transform((v): Kesiapan | null => {
  if (v == null) return null;
  const p = kesiapanShape.safeParse(v);
  return p.success ? p.data : null;
});
export const bebanLatihanShape = z.object({
  tanggal: strNO,
  trimpHariIni: numNO, atl: numNO, ctl: numNO, tsb: numNO, acwr: numNO,
  acwrMetode: strNO, acwrLabel: strNO,
  seri28Hari: z.array(z.object({ tanggal: strNO, trimp: numNO })).nullable().optional(),
  fokusBeban4Minggu: z.object({
    aerobikRendahMenit: numNO, aerobikTinggiMenit: numNO, anaerobikMenit: numNO, metode: strNO,
  }).nullable().optional(),
  sesiTanpaHR: z.array(z.number()).nullable().optional(),
  konteksDonor: z.record(z.string(), z.unknown()).nullable().optional(),
  nHariRiwayat: numNO,
  sumberTrimp28Hari: z.record(z.string(), z.number()).nullable().optional(),
  catatan: strNO,
});
export const bebanLatihanLenient = z.unknown().transform((v): BebanLatihan | null => {
  if (v == null) return null;
  const p = bebanLatihanShape.safeParse(v);
  return p.success ? p.data : null;
});
export const pelatihTidurShape = z.object({
  tanggal: strNO,
  kebutuhanMalamIni: z.object({
    totalJam: numNO, dasarJam: numNO, penyesuaianBebanMenit: numNO,
    pelunasanUtangMenit: numNO, utang7HariJam: numNO,
  }).nullable().optional(),
  kebutuhanMalamTadiJam: numNO,
  utang7Hari: z.object({ jam: numNO, nMalam: numNO, metode: strNO, label: strNO }).nullable().optional(),
  jamTidurTarget: strNO, jamTidurBertahap: strNO, jamBangunRencana: strNO, latensiMenit: numNO,
  konsistensi: z.object({ skor: numNO, sdMulaiMenit: numNO, sdBangunMenit: numNO, nMalam: numNO }).nullable().optional(),
  hrNadir: z.object({ jam: strNO, bpm: numNO, menitDariMulai: numNO, jumlahTitik: numNO }).nullable().optional(),
  midpoint: z.object({ jam: strNO, simpanganMenit: numNO, variabilitasSDMenit: numNO, nMalam: numNO }).nullable().optional(),
  rechargeRate: z.object({ poinPerJam: numNO, chargedPoin: numNO, durasiTidurJam: numNO, tanggal: strNO }).nullable().optional(),
  penandaSesiMalam: z.array(z.record(z.string(), z.unknown())).nullable().optional(),
  labelKeyakinan: strNO,
  catatan: strNO,
});
export const pelatihTidurLenient = z.unknown().transform((v): PelatihTidur | null => {
  if (v == null) return null;
  const p = pelatihTidurShape.safeParse(v);
  return p.success ? p.data : null;
});
export const briefMalamShape = z.object({
  versi: numNO, tanggal: strNO, judul: strNO,
  baris: z.array(z.object({ teks: strNO, sumber: strNO })).nullable().optional(),
  targetTidur: z.object({
    jam: strNO, kebutuhanJam: numNO, sumber: strNO, utang7HariJam: numNO, jamTidurBertahap: strNO,
  }).nullable().optional(),
  sorotan: z.unknown().optional(),
  persiapanBesok: z.object({ tanggal: strNO, teks: strNO, sumber: strNO }).nullable().optional(),
  catatanBahasa: strNO,
  catatan: strNO,
});
export const briefMalamLenient = z.unknown().transform((v): BriefMalam | null => {
  if (v == null) return null;
  const p = briefMalamShape.safeParse(v);
  return p.success ? p.data : null;
});
export const konteksHidupShape = z.object({
  versi: numNO, tanggal: strNO, judul: strNO,
  kandidatPulih: z.record(z.string(), z.unknown()).nullable().optional(),
  alasanKandidatPulih: strNO,
  pemicuException: z.object({
    aktif: boolNO,
    sinyal: z.array(z.string()).nullable().optional(),
    saranTag: z.array(z.string()).nullable().optional(),
    alasan: strNO,
  }).nullable().optional(),
  frekuensiPemicu: z.record(z.string(), z.unknown()).nullable().optional(),
  jumlahCatatanHidup: numNO,
  definisiSesiBebanTinggi: strNO,
  catatan: strNO,
});
export const konteksHidupLenient = z.unknown().transform((v): KonteksHidup | null => {
  if (v == null) return null;
  const p = konteksHidupShape.safeParse(v);
  return p.success ? p.data : null;
});
export const radarAnomaliShape = z.object({
  target: strNO, status: strNO, statusLabel: strNO, jumlahSinyalAktif: numNO,
  sinyal: z.record(z.string(), z.boolean().nullable()).nullable().optional(),
  zSkor: z.record(z.string(), z.number().nullable()).nullable().optional(),
  spo2: numNO, nadirMenitSejak1800: numNO, ambangNadirMenit: numNO, metodeZ: strNO,
  konteks: z.object({
    adaOlahragaBeratKemarin: boolNO, bebanKemarin: numNO, sumberBeban: strNO, catatan: strNO,
  }).nullable().optional(),
  riwayat28Hari: z.object({ totalPeringatan: numNO, daftar: z.array(z.unknown()).nullable().optional() }).nullable().optional(),
  sidikJariPraSakit: z.unknown().optional(),
  catatanSidikJari: strNO,
  catatan: strNO,
});
export const radarAnomaliLenient = z.unknown().transform((v): RadarAnomali | null => {
  if (v == null) return null;
  const p = radarAnomaliShape.safeParse(v);
  return p.success ? p.data : null;
});
export const lonjakanSesiShape = z.object({
  terdeteksi: boolNO, label: strNO, rasioDariTerpanjang: numNO, terpanjang30HariM: numNO, jendelaHari: numNO,
});
export const kecerdasanLariSesiShape = z.object({
  tanggal: strNO, activityId: numNO, tipe: strNO, jarakM: numNO,
  ef: numNO, decouplingPersen: numNO, decouplingLabel: strNO,
  cadenceLock: z.object({ kemungkinan: boolNO, label: strNO, fraksi: numNO, kandidat: strNO }).nullable().optional(),
  lonjakanSesi: lonjakanSesiShape.nullable().optional(),
  sumberSeri: boolNO,
});
export const kecerdasanLariShape = z.object({
  target: strNO,
  sesiLari: z.array(kecerdasanLariSesiShape).nullable().optional(),
  trenEF: z.array(kecerdasanLariSesiShape).nullable().optional(),
  jumlahSesi: numNO, jumlahSesiBerseri: numNO, jumlahLonjakanSesi: numNO,
  prediksiRiegel10km: z.object({
    jarakTargetKm: numNO, perkiraanDetik: numNO, perkiraanMenit: numNO, label: strNO,
    dasarTanggal: strNO, dasarJarakM: numNO, dasarDurasiDetik: numNO,
  }).nullable().optional(),
  prediksiRiegelLabel: strNO,
  catatanCuaca: strNO,
  metode: strNO,
});
export const kecerdasanLariLenient = z.unknown().transform((v): KecerdasanLari | null => {
  if (v == null) return null;
  const p = kecerdasanLariShape.safeParse(v);
  return p.success ? p.data : null;
});
export const stresResiliensiShape = z.object({
  target: strNO, sumberBeban: strNO, modeBeban: strNO,
  kelasHariTarget: strNO, alasanHariTarget: strNO,
  hitungan14Hari: z.record(z.string(), z.number().nullable()).nullable().optional(),
  hari14: z.array(z.record(z.string(), z.unknown())).nullable().optional(),
  tabelLag: z.array(z.object({
    lagHari: numNO, metrik: strNO, metrikLabel: strNO, spearman: numNO,
    nPasangan: numNO, labelGuardrail: strNO, labelGuardrailAwam: strNO,
  })).nullable().optional(),
  catatanLag: strNO,
  resiliensi4Minggu: z.array(z.object({
    dari: strNO, sampai: strNO, hariStresTinggi: numNO, hariPemulihan: numNO,
    rasioPulihPerBerat: numNO, label: strNO,
  })).nullable().optional(),
  catatanResiliensi: strNO,
  stressDecayTime: z.object({ status: strNO, alasan: strNO, nilai: numNO }).nullable().optional(),
});
export const stresResiliensiLenient = z.unknown().transform((v): StresResiliensi | null => {
  if (v == null) return null;
  const p = stresResiliensiShape.safeParse(v);
  return p.success ? p.data : null;
});
export const healthspanShape = z.object({
  versi: numNO, tanggal: strNO, judul: strNO,
  petaTebingTidur: z.object({
    bins: z.array(z.object({
      bin: strNO, label: strNO, n: numNO, nRhrEsok: numNO,
      medianHrvMalamBerikutnya: numNO, medianRhrEsok: numNO,
      labelKeyakinan: strNO, labelKeyakinanTeks: strNO,
    })).nullable().optional(),
    ambangTebing: z.object({
      antaraBin: z.array(z.string()).nullable().optional(),
      labelBin: z.array(z.string()).nullable().optional(),
      selisihMedianHrvMs: numNO, medianDari: numNO, medianKe: numNO,
      arah: strNO, labelKeyakinan: strNO,
    }).nullable().optional(),
    alasanAmbang: strNO,
    catatanBin: strNO,
  }).nullable().optional(),
  petaTebingBeban: z.unknown().optional(),
  tahunKeTahun: z.object({ status: strNO, alasan: strNO }).nullable().optional(),
  ringkasanBulanan: z.unknown().optional(),
  alasanRingkasanBulanan: strNO,
  catatan: strNO,
});
export const healthspanLenient = z.unknown().transform((v): Healthspan | null => {
  if (v == null) return null;
  const p = healthspanShape.safeParse(v);
  return p.success ? p.data : null;
});
export const rencanaAdaptifShape = z.object({
  versi: numNO, tanggalAcuan: strNO, mulaiTanggal: strNO,
  hari: z.array(z.object({
    tanggal: strNO, namaHari: strNO, fokus: strNO, batasIntensitas: strNO, alasan: strNO,
  })).nullable().optional(),
  aturanAktif: z.array(z.string()).nullable().optional(),
  polaHari: z.unknown().optional(),
  masukan: z.unknown().optional(),
  catatan: strNO,
  catatanBahasa: strNO,
});
export const rencanaAdaptifLenient = z.unknown().transform((v): RencanaAdaptif | null => {
  if (v == null) return null;
  const p = rencanaAdaptifShape.safeParse(v);
  return p.success ? p.data : null;
});
export const laporanPdfUnduhanShape = z.object({
  tersedia: z.boolean(),
  tanggalTeks: z.string(),
  catatan: z.string(),
  berkas: z.array(z.object({
    id: z.string(),
    label: z.string(),
    periodeTeks: z.string(),
    namaBerkas: z.string(),
    ukuranBytes: z.number(),
    urlUnduh: z.string().nullable(),
    // D183-G 1(d): batas data & id sinkron AKTUAL dari penunjuk
    // laporan_terbaru.json (null jujur bila berkas tak terbaca).
    dataSampai: z.string().nullable(),
    syncId: z.number().nullable(),
  })),
});
export const ambientStatusShape = z.enum([
  "future", "excluded", "ringan", "sedang", "berat",
  "tidak_diketahui", "kemungkinan_tidak_dipakai",
]);
