// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 9 dari 27; perilaku identik, hanya struktur berkas.
import { laporanPdfUnduhanShape } from "./leaf";
import { z, type Ctx } from "@hatch/space-sdk";





import { privileged } from "@space/privileged";
import type { BebanLatihan, BriefMalam, Kesiapan, KonteksHidup, PelatihTidur } from "./libS06";
import { LONJAKAN_LABEL_PERSIS, labelKeyakinanAwam } from "./libS07";
import type { Healthspan, KecerdasanLari, RadarAnomali, RencanaAdaptif, StresResiliensi } from "./libS07";
import { fmtAngkaAwam } from "./libS10";
import { fmtDesimal1Id, fmtTanggalId, fmtTanggalSingkatId } from "./libS11";

// ---------- Blueprint v2.0: view-model Kecerdasan Lari (M4) ----------
// Per aktivitas (dicocokkan activityId blok): EF ditampilkan apa
// adanya dari blok; decoupling diterjemahkan SPEC — penurunan ≤ 5%
// "Kecepatan terjaga sampai akhir", di atasnya "Melambat di paruh
// kedua" — di samping label blok. Cadence lock: peringatan hanya
// bila blok menyatakan kemungkinan. Prediksi Riegel SELALU berlabel
// blok "perkiraan rumus Riegel".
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
    jarakTeks: sesi.jarakM != null ? `${fmtDesimal1Id(sesi.jarakM / 1000)} km` : null,
    decouplingKata,
    decouplingLabel: sesi.decouplingLabel ?? null,
    decouplingPersenTeks: persen != null ? `${fmtDesimal1Id(persen)}%` : null,
    cadencePeringatan,
    sumberSeri: sesi.sumberSeri === true,
    lonjakanTerdeteksi,
    lonjakanLabel,
    lonjakanRasioTeks: lonjakanTerdeteksi && lj?.rasioDariTerpanjang != null ? `${fmtDesimal1Id(lj.rasioDariTerpanjang)}× dari lari terpanjangmu 30 hari sebelumnya` : null,
    lonjakanDasarTeks: lonjakanTerdeteksi && lj?.terpanjang30HariM != null ? `${fmtDesimal1Id(lj.terpanjang30HariM / 1000)} km` : null,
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

// ---------- Blueprint v2.0: view-model Stres & Ketahanan (M7) ----------
// Tabel efek tunda memakai labelGuardrailAwam BLOK apa adanya;
// arah hanya terjemahan tanda angka blok. Waktu pulih stres:
// stressDecayTime blok berkata jujur (status + alasan apa adanya) —
// tidak diproksikan.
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

// ---------- Blueprint v2.0: view-model Peta Pengaruh Tidur (M9/healthspan) ----------
// Tabel kelompok durasi tidur → detak istirahat & HRV esok, tiap
// baris berlabel keyakinan DARI BLOK (labelKeyakinanTeks). Bagian
// tahun-ke-tahun menampilkan teks "belum bisa" blok apa adanya.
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
    ? `Perubahan paling terasa antara tidur ${amb.labelBin?.[0]} dan ${amb.labelBin?.[1]}: nilai tengah daya pulih malam berikutnya ${amb.arah === "turun" ? "turun" : "naik"} ${fmtDesimal1Id(amb.selisihMedianHrvMs)} ms.`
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

// ---------- Blueprint v2.0: view-model Rencana Pekan Ini (M11) ----------
// Kategori hari mengikuti SPEC: fokus "Olahraga utama…" → Olahraga
// utama; batasIntensitas "istirahat" → Istirahat; selain itu Ringan.
// Catatan blok (rencana dibuat manual di Garmin Connect) diteruskan
// apa adanya.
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

// ---------- Blueprint v2.0: fixture tes AG56–AG65 ----------
// Nilai PERSIS blok nyata snapshot Program Blueprint v2.0
// (2 Des 2026) — pola fixture AG43/AG51.
export function blueprintFixtureKesiapan(): Kesiapan {
  return {
    tanggal: "2026-12-02", skor: 23, zona: "Merah", status: "aktif",
    komponen: {
      hrv: { skor: 0.0, z: -4.99, nilai: 48.0, baseline: 85.0, n: 21 },
      rhr: { skor: 29.8, z: 1.35, nilai: 57.0, baseline: 51.0, n: 21 },
      respirasi: { skor: 39.9, z: 0.67, nilai: 17.0, baseline: 16.0, n: 21 },
      tidur: { skor: 0.0, aktualJam: 1.15, kebutuhanJam: 9.75, penaltiUtangPoin: 20.0, utang7HariJam: 13.97 },
      beban: { skor: 100.0, acwr: 0.912 },
    },
    bobotDipakai: { hrv: 0.35, rhr: 0.2, tidur: 0.25, beban: 0.15, respirasi: 0.05 },
    respirasiDialihkanKeHrv: false,
    batasMaks: { aktif: true, alasan: "tidur semalam kurang dari separuh kebutuhan" },
    alasan: "Penahan utama: HRV (skor komponen 0). Skor dibatasi karena tidur semalam kurang dari separuh kebutuhan.",
    arahAktivitas: "Fokus pemulihan: gerak ringan dan tidur lebih awal.",
    ditahanSakit: null,
    labelKeyakinan: "pola",
    catatan: "Skor Kesiapan dihitung terbuka dari HRV, detak istirahat, tidur, beban, dan respirasi terhadap kebiasaanmu sendiri (baseline 28 hari). Ini heuristik pribadi, bukan skor Garmin/Whoop dan bukan penilaian medis.",
  };
}

export function blueprintFixtureBeban(): BebanLatihan {
  const trimp28 = [0.0, 46.4, 108.4, 40.5, 0.0, 245.4, 0.0, 0.0, 58.3, 0.0, 193.5, 0.0, 88.8, 154.2, 0.0, 0.0, 0.0, 83.8, 0.0, 188.2, 0.0, 0.0, 61.7, 0.0, 0.0, 0.0, 295.1, 0.0];
  const tanggal28 = ["2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"];
  return {
    tanggal: "2026-12-02", trimpHariIni: 0.0, atl: 58.8, ctl: 42.0, tsb: -16.8, acwr: 0.912,
    acwrMetode: "rata-rata TRIMP 7 hari / 28 hari (blueprint)", acwrLabel: "aman (0,8–1,3)",
    seri28Hari: tanggal28.map((tanggal, i) => ({ tanggal, trimp: trimp28[i] ?? 0 })),
    fokusBeban4Minggu: {
      aerobikRendahMenit: 1210.2, aerobikTinggiMenit: 225.8, anaerobikMenit: 2.2,
      metode: "Menit zona dari titik seri (tertimbang waktu); sesi tanpa seri dihitung utuh pada zona HR rata-ratanya. Zona: rendah < 76% HR maks, tinggi 76–89%, anaerobik >= 90%.",
    },
    sesiTanpaHR: [], konteksDonor: null, nHariRiwayat: 63,
    sumberTrimp28Hari: { seri: 11, "rata-rata": 1, "tanpa-hr": 0 },
    catatan: "TRIMP Banister (HR maks 195). ATL = kelelahan 7 hari, CTL = kebugaran 42 hari, TSB = CTL − ATL (Form). Sesi tanpa data HR ditandai 'HR tidak tersedia', bukan nol.",
  };
}

export function blueprintFixturePelatih(): PelatihTidur {
  return {
    tanggal: "2026-12-02",
    kebutuhanMalamIni: { totalJam: 9.0, dasarJam: 8.0, penyesuaianBebanMenit: 0.0, pelunasanUtangMenit: 60.0, utang7HariJam: 18.04 },
    kebutuhanMalamTadiJam: 9.75,
    utang7Hari: { jam: 18.04, nMalam: 7, metode: "berbobot (7-i)/7, malam terbaru berbobot 1", label: "utang 7 hari (rumus pelatih tidur)" },
    jamTidurTarget: "21:13", jamTidurBertahap: "01:12", jamBangunRencana: "06:28", latensiMenit: 15,
    konsistensi: { skor: 53.8, sdMulaiMenit: 80.3, sdBangunMenit: 35.2, nMalam: 14 },
    hrNadir: { jam: "06:06", bpm: 59, menitDariMulai: 59.9, jumlahTitik: 59 },
    midpoint: { jam: "06:05", simpanganMenit: 135.3, variabilitasSDMenit: 45.3, nMalam: 14 },
    rechargeRate: { poinPerJam: 0.0, chargedPoin: 0, durasiTidurJam: 1.15, tanggal: "2026-12-02" },
    penandaSesiMalam: [],
    labelKeyakinan: "indikasi_awal",
    catatan: "Kebutuhan = 8 jam dasar + penyesuaian beban + sepertiga utang 7 hari. Utang di sini adalah bahan hitung pelatih tidur; kartu utang utama tetap menampilkan rentang jujur dari perhitungan terpisah.",
  };
}

export function blueprintFixtureBrief(): BriefMalam {
  return {
    versi: 1, tanggal: "2026-12-02", judul: "Brief malam",
    baris: [
      { teks: "Beban latihanmu saat ini: keseimbangan segar-lelahmu -16,8.", sumber: "dari datamu" },
      { teks: "Stres rata-rata hari ini 45 poin — di atas kebiasaanmu (biasanya sekitar 25 poin).", sumber: "dari datamu" },
      { teks: "Langkah hari ini 1.915 dari target 4.570 (42%).", sumber: "dari datamu" },
      { teks: "Tidak ada aktivitas olahraga yang tercatat hari ini.", sumber: "dari datamu" },
    ],
    targetTidur: { jam: "21:13", kebutuhanJam: null, sumber: "dari datamu", utang7HariJam: null, jamTidurBertahap: "01:12" },
    sorotan: null,
    persiapanBesok: { tanggal: "2026-12-03", teks: "Besok rencananya: Gerak ringan / jalan (ringan).", sumber: "dari datamu" },
    catatanBahasa: "Brief ini ringkasan malam dari angka yang tercatat hari ini, bukan saran medis.",
    catatan: "Baris ringkasan selalu berlabel 'dari datamu' karena dihitung dari catatanmu sendiri hari ini.",
  };
}

export function blueprintFixtureKonteks(): KonteksHidup {
  return {
    versi: 1, tanggal: "2026-12-02", judul: "Konteks hidup",
    kandidatPulih: null,
    alasanKandidatPulih: "tidak ada episode terbuka — jurnal konteks hidup masih kosong, belum ada catatan sakit atau cedera",
    pemicuException: {
      aktif: true,
      sinyal: [
        "Daya pulih semalam jauh di bawah kebiasaanmu (penyimpangan -4,99 kali sebaran wajar, ambang -2)",
        "Stres hari ini jauh di atas kebiasaanmu (penyimpangan 4,50 kali sebaran wajar, ambang +2)",
      ],
      saranTag: ["Kerjaan padat", "Begadang", "Makan kemalaman", "Kurang fit"],
      zHrv: -4.991231620126805, zStres: 4.496605063177301, sesiBebanTinggi: [],
    } as KonteksHidup["pemicuException"],
    jumlahCatatanHidup: 0,
    catatan: "Kandidat pulih hanya saran untuk menandai catatan jurnalmu sudah pulih — bukan penilaian medis.",
  };
}

export function blueprintFixtureRadar(): RadarAnomali {
  return {
    target: "2026-12-02", status: "pantau", statusLabel: "Pantau", jumlahSinyalAktif: 2,
    sinyal: { detakIstirahatNaik: false, hrvTurun: true, napasNaik: false, spo2Rendah: false, nadirBergeserLarut: true },
    zSkor: { rhr: 1.35, hrv: -4.99, respirasi: 0.67 },
    spo2: 97.0, nadirMenitSejak1800: 726.0, ambangNadirMenit: 715.6, metodeZ: "derived_daily",
    konteks: {
      adaOlahragaBeratKemarin: true, bebanKemarin: 295.1, sumberBeban: "TRIMP Banister (beban_trimp)",
      catatan: "Kemarin ada olahraga berat, jadi sinyal hari ini dibaca sebagai pantauan, bukan peringatan — sebagian sinyal bisa berasal dari pemulihan latihan.",
    },
    riwayat28Hari: { totalPeringatan: 6, daftar: [] },
    sidikJariPraSakit: null,
    catatanSidikJari: "belum ada episode sakit tercatat; sidik jari terbentuk setelah >= 2 episode tercatat",
    catatan: "Ini bukan diagnosis; bila merasa tidak fit, konsultasikan ke tenaga kesehatan.",
  };
}

export function blueprintFixtureLari(): KecerdasanLari {
  return {
    target: "2026-12-02",
    sesiLari: [
      { tanggal: "2026-11-13", activityId: 25063677752, tipe: "running", jarakM: 5062.4, ef: 0.7623, decouplingPersen: 7.4, decouplingLabel: "basis aerobik masih berkembang", cadenceLock: { kemungkinan: false, label: null, fraksi: 0.0, kandidat: "2x cadence" }, sumberSeri: true },
      { tanggal: "2026-11-22", activityId: 25157738123, tipe: "running", jarakM: 5065.6, ef: 0.727, decouplingPersen: 13.85, decouplingLabel: "basis aerobik masih berkembang", cadenceLock: { kemungkinan: false, label: null, fraksi: 0.134, kandidat: "2x cadence" }, sumberSeri: true },
      { tanggal: "2026-10-04", activityId: 24600502708, tipe: "running", jarakM: 2104.9, ef: 0.8617, decouplingPersen: null, decouplingLabel: "seri tidak tersedia", cadenceLock: { kemungkinan: false, label: "seri tidak tersedia", fraksi: null, kandidat: null }, sumberSeri: false },
    ],
    jumlahSesi: 13, jumlahSesiBerseri: 4,
    prediksiRiegel10km: { jarakTargetKm: 10, perkiraanDetik: 5579.1, perkiraanMenit: 93.0, label: "perkiraan rumus Riegel", dasarTanggal: "2026-11-22", dasarJarakM: 5065.6, dasarDurasiDetik: 2713.1 },
    prediksiRiegelLabel: null,
    catatanCuaca: "Konteks cuaca sesi BELUM diperhitungkan: data cuaca per sesi tidak tersimpan (Fase 2 blueprint), jadi perbandingan EF antar sesi belum disesuaikan cuaca.",
    metode: "EF sesi berseri = rata-rata kecepatan titik (m/detik) x 60 / rata-rata detak titik.",
  };
}

export function blueprintFixtureStres(): StresResiliensi {
  return {
    target: "2026-12-02", sumberBeban: "TRIMP Banister (beban_trimp)", modeBeban: "trimp",
    kelasHariTarget: "kerja/mental", alasanHariTarget: "stres harian tinggi",
    hitungan14Hari: { fisik: 1, "kerja/mental": 2, campuran: 1, ringan: 10 },
    tabelLag: [
      { lagHari: 1, metrik: "hrv_last_night", metrikLabel: "HRV malam", spearman: -0.734, nPasangan: 61, labelGuardrail: "pola", labelGuardrailAwam: "pola (menunggu gerbang statistik agen wawasan)" },
      { lagHari: 1, metrik: "resting_hr", metrikLabel: "Detak istirahat", spearman: 0.435, nPasangan: 62, labelGuardrail: "pola", labelGuardrailAwam: "pola (menunggu gerbang statistik agen wawasan)" },
      { lagHari: 2, metrik: "hrv_last_night", metrikLabel: "HRV malam", spearman: 0.255, nPasangan: 60, labelGuardrail: "pola", labelGuardrailAwam: "pola (menunggu gerbang statistik agen wawasan)" },
    ],
    catatanLag: "Tabel ini hanya menyajikan angka lag + label keyakinan; klaim pola resmi adalah wewenang gerbang statistik agen wawasan.",
    resiliensi4Minggu: [
      { dari: "2026-11-26", sampai: "2026-12-02", hariStresTinggi: 0, hariPemulihan: 3, rasioPulihPerBerat: null, label: "tidak ada hari stres tinggi pada pekan ini" },
    ],
    catatanResiliensi: "Proksi berbasis hari karena seri menit stres tidak tersedia: hari stres tinggi = rata-rata harian >= 51 (Medium ke atas), hari pemulihan = <= 25 (Rest).",
    stressDecayTime: { status: "belum bisa dihitung", alasan: "Tidak ada seri waktu stres di data tersimpan; yang tersedia hanya agregat harian (rata-rata dan maksimum), jadi waktu peluruhan stres tidak dapat dihitung jujur dan tidak diproksikan.", nilai: null },
  };
}

export function blueprintFixtureHealthspan(): Healthspan {
  return {
    versi: 1, tanggal: "2026-12-02", judul: "Peta jangka panjang",
    petaTebingTidur: {
      bins: [
        { bin: "<4", label: "<4 jam", n: 16, nRhrEsok: 17, medianHrvMalamBerikutnya: 87.5, medianRhrEsok: 51.0, labelKeyakinan: "pola", labelKeyakinanTeks: "pola yang cukup kuat" },
        { bin: "4-5", label: "4–5 jam", n: 25, nRhrEsok: 25, medianHrvMalamBerikutnya: 81.0, medianRhrEsok: 52.0, labelKeyakinan: "pola", labelKeyakinanTeks: "pola yang cukup kuat" },
        { bin: "6-7", label: "6–7 jam", n: 3, nRhrEsok: 3, medianHrvMalamBerikutnya: 75.0, medianRhrEsok: 53.0, labelKeyakinan: "data_belum_cukup", labelKeyakinanTeks: "data belum cukup" },
      ],
      ambangTebing: { antaraBin: ["<4", "4-5"], labelBin: ["<4 jam", "4–5 jam"], selisihMedianHrvMs: 6.5, medianDari: 87.5, medianKe: 81.0, arah: "turun", labelKeyakinan: "pola" },
      alasanAmbang: null,
      catatanBin: "n = jumlah malam dalam kelompok yang punya catatan esok harinya; nilai tengah daya pulih memakai HRV malam berikutnya, detak istirahat memakai nilai esok hari.",
    },
    tahunKeTahun: { status: "belum bisa", alasan: "data baru sejak 1 Okt 2026; perbandingan tahun-ke-tahun pertama mungkin pada Okt 2027" },
    catatan: "Peta tebing membaca pola dari datamu sendiri, bukan sebab-akibat: kelompok dengan contoh sedikit berlabel 'data belum cukup' dan tidak dipakai menyatakan ambang. Beban mingguan memakai beban linear proyek (proksi, bukan TRIMP).",
  };
}

export function blueprintFixtureRencana(): RencanaAdaptif {
  return {
    versi: 1, tanggalAcuan: "2026-12-02", mulaiTanggal: "2026-12-03",
    hari: [
      { tanggal: "2026-12-03", namaHari: "Kamis", fokus: "Gerak ringan / jalan", batasIntensitas: "ringan", alasan: "Hari pengisi di antara hari olahraga utama, bergantian gerak ringan dan mobilitas." },
      { tanggal: "2026-12-04", namaHari: "Jumat", fokus: "Olahraga utama (pola harimu: Jumat)", batasIntensitas: "ringan", alasan: "Dalam 42 hari terakhir kamu beraktivitas 3 dari 6 hari Jumat (50%). Batas 'ringan' mengikuti kesiapan hari ini." },
      { tanggal: "2026-12-07", namaHari: "Senin", fokus: "Hari istirahat", batasIntensitas: "istirahat", alasan: "Senin adalah hari paling jarang beraktivitas dalam pola 42 harimu (0 kali), jadi dijadikan hari istirahat penuh." },
    ],
    aturanAktif: ["Hari olahraga utama dari pola 42 hari terakhir: Selasa (6 dari 6 kali, 100%), Jumat (3 dari 6 kali, 50%), Minggu (5 dari 6 kali, 83%)."],
    catatan: "Rencana tampil di aplikasi untuk dibuat manual di Garmin Connect (API pull-only)",
    catatanBahasa: "Rencana ini susunan mingguan dari pola harimu sendiri dan angka kesiapan hari ini — bukan program latihan medis dan bukan janji hasil.",
  };
}

// ---------- Blueprint v2.0: Laporan PDF (M13, SPEC Bagian 11) ----------
// Kartu Dashboard "Laporan PDF" dengan unduhan SUNGGUHAN (perintah user
// 2026-12-03 00:22): platform Space MENYEDIAKAN jalur penyajian berkas —
// ctx.blobs menyimpan byte biner dan ctx.blobs.getUrl menyajikannya.
// Alurnya: action getLaporanPdfUnduhan membaca ketiga berkas PDF
// pipeline lewat privileged readReportPdf (daftar putih ketat per
// format, base64 karena PDF biner), memverifikasi magic "%PDF-",
// menyimpan byte-nya sebagai blob application/pdf, lalu mengembalikan
// URL unduh per format. Label format PERSIS sebutan user — "Laporan
// 7 Hari", "Laporan Sebulan", "Ringkasan Dokter" (mesin laporan v2,
// D129-G — bukan lagi Mingguan/Bulanan/Doctor Brief).
// D183-G Bagian 1(d): TIDAK ada lagi nama berkas / label tanggal /
// teks periode BEKU di konstanta ini (cacat beku set 2026-12-03 sudah
// dihapus). Nama berkas, tanggal terbit, dan teks periode DITURUNKAN
// saat muat dari data AKTUAL yang dikembalikan readReportPdf (medan
// berkas + data_sampai penunjuk laporan_terbaru.json) oleh fungsi
// turunan murni di bawah; kunci blob pun memakai nama berkas aktual.
// Sebelum membaca, loadLaporanPdfUnduhan memanggil privileged
// ensureLaporanSegar SATU kali (jembatan laporan_kesegaran.py) —
// gagal-lunak: unduhan tidak pernah gagal total karena kesegaran.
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

// Tanggal data pertama basis data proyek (MIN(date) history.db) —
// awal rentang Ringkasan Dokter, yang memang mencakup SELURUH data
// tercatat (hitung_klinis pipeline: MIN(date) s/d batas data).
export const AWAL_DATA_LAPORAN = "2026-10-01";

// Geser tanggal ISO (YYYY-MM-DD) sejumlah hari kalender (UTC murni,
// tanpa zona) — null bila masukan bukan tanggal ISO yang sah.
export function geserTanggalIso(iso: string | null | undefined, deltaHari: number): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaHari * 86400000);
  if (!Number.isFinite(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

// Selisih hari kalender inklusif dariIso..sampaiIso (null bila tak sah).
export function selisihHariInklusif(dariIso: string, sampaiIso: string): number | null {
  const a = Date.parse(`${dariIso}T00:00:00Z`);
  const b = Date.parse(`${sampaiIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  return Math.round((b - a) / 86400000) + 1;
}

// Teks rentang dua tanggal (tahun hanya di ujung bila tahun sama;
// tahun ditulis dua-duanya bila rentang lintas tahun).
export function rentangPeriodeTeks(dariIso: string, sampaiIso: string): string {
  if (dariIso.slice(0, 4) === sampaiIso.slice(0, 4)) {
    return `${fmtTanggalSingkatId(dariIso)} – ${fmtTanggalId(sampaiIso)}`;
  }
  return `${fmtTanggalId(dariIso)} – ${fmtTanggalId(sampaiIso)}`;
}

// Teks periode per format DITURUNKAN dari data_sampai penunjuk —
// jendela yang sama dengan mesin laporan: 7 Hari = 7 hari kalender
// berakhir di data_sampai; Sebulan = 30 hari berakhir di data_sampai;
// Dokter = seluruh data sejak AWAL_DATA_LAPORAN s/d data_sampai.
// Null jujur bila data_sampai tidak tersedia.
export function periodeLaporanTeks(id: string, dataSampai: string | null | undefined): string | null {
  if (!dataSampai) return null;
  if (id === "mingguan") {
    const awal = geserTanggalIso(dataSampai, -6);
    return awal ? `Pekan ${rentangPeriodeTeks(awal, dataSampai)}` : null;
  }
  if (id === "bulanan") {
    const awal = geserTanggalIso(dataSampai, -29);
    return awal ? `Periode 30 hari · ${rentangPeriodeTeks(awal, dataSampai)}` : null;
  }
  if (id === "dokter") {
    const n = selisihHariInklusif(AWAL_DATA_LAPORAN, dataSampai);
    return n != null ? `${rentangPeriodeTeks(AWAL_DATA_LAPORAN, dataSampai)} · ${n} hari tercatat` : null;
  }
  return null;
}

// Label tanggal terbit dari AKHIRAN tanggal nama berkas aktual
// (…_YYYY-MM-DD.pdf) dalam format Indonesia — null bila pola tak ada.
export function tanggalTerbitTeks(namaBerkas: string | null | undefined): string | null {
  const m = namaBerkas?.match(/_(\d{4}-\d{2}-\d{2})\.pdf$/);
  return m?.[1] ? fmtTanggalId(m[1]) : null;
}

// Menghitung jumlah halaman PDF dari byte-nya: objek pohon halaman
// ReportLab membawa "/Count N" — nilai terbesar dari semua kemunculan
// adalah jumlah halaman dokumen. Dipakai tes AG68 untuk mengunci
// jumlah halaman set contoh D184-G (7 Hari 5, Sebulan 6, Dokter 3;
// mengganti set contoh v2 3/5/2).
export function hitungHalamanPdf(bytes: Uint8Array): number | null {
  let teks = "";
  const LANGKAH = 65536;
  for (let i = 0; i < bytes.length; i += LANGKAH) {
    teks += String.fromCharCode(...bytes.subarray(i, Math.min(i + LANGKAH, bytes.length)));
  }
  let maks: number | null = null;
  for (const m of teks.matchAll(/\/Count\s+(\d+)/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && (maks == null || n > maks)) maks = n;
  }
  return maks;
}

// Dekoder base64 murni (tanpa bergantung atob/Buffer di runtime action)
// untuk byte PDF dari privileged readReportPdf.
export const B64_ALFABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function base64KeBytes(b64: string): Uint8Array {
  const bersih = b64.replace(/[^A-Za-z0-9+/=]/g, "");
  const out: number[] = [];
  for (let i = 0; i < bersih.length; i += 4) {
    const c0 = B64_ALFABET.indexOf(bersih[i] ?? "A");
    const c1 = B64_ALFABET.indexOf(bersih[i + 1] ?? "A");
    const ch2 = bersih[i + 2] ?? "=";
    const ch3 = bersih[i + 3] ?? "=";
    const c2 = ch2 === "=" ? 0 : B64_ALFABET.indexOf(ch2);
    const c3 = ch3 === "=" ? 0 : B64_ALFABET.indexOf(ch3);
    out.push((c0 << 2) | (c1 >> 4));
    if (ch2 !== "=") out.push(((c1 & 15) << 4) | (c2 >> 2));
    if (ch3 !== "=") out.push(((c2 & 3) << 6) | c3);
  }
  return new Uint8Array(out);
}



// Memuat ketiga PDF laporan: (D183-G 1d) periksa kesegaran SATU kali
// lewat privileged ensureLaporanSegar SEBELUM membaca — apa pun
// hasilnya (termasuk kontrak tak tersedia / skrip gagal), muat
// DILANJUTKAN dari penunjuk seperti biasa (gagal-lunak). Lalu per
// format: baca byte nyata lewat privileged, simpan ke blob Space
// dengan kunci nama berkas AKTUAL (hanya bila belum ada / ukuran
// berubah), kembalikan URL unduh. Nama berkas, teks periode, dan
// tanggal terbit semuanya diturunkan dari jawaban readReportPdf
// (berkas + data_sampai penunjuk), BUKAN konstanta. Format yang
// berkasnya gagal dibaca mendapat urlUnduh=null — klien
// menampilkannya TANPA tautan (tidak ada tombol unduh palsu).
// Dipakai action getLaporanPdfUnduhan dan tes AG68.
export async function loadLaporanPdfUnduhan(ctx: Ctx): Promise<z.infer<typeof laporanPdfUnduhanShape>> {
  try {
    await ctx.executePrivileged(privileged.ensureLaporanSegar, {});
  } catch {
    // Gagal-lunak D183-G: kesegaran gagal tidak menggagalkan unduhan.
  }
  const berkas: z.infer<typeof laporanPdfUnduhanShape>["berkas"] = [];
  let tanggalTeks: string | null = null;
  for (const b of LAPORAN_PDF_INFO.berkas) {
    let urlUnduh: string | null = null;
    let ukuranBytes = 0;
    let namaBerkas = "";
    let periodeTeks = "";
    let dataSampai: string | null = null;
    let syncId: number | null = null;
    try {
      const read = await ctx.executePrivileged(privileged.readReportPdf, { format: b.id });
      namaBerkas = read.berkas ?? "";
      dataSampai = read.data_sampai ?? null;
      syncId = read.sync_id ?? null;
      periodeTeks = periodeLaporanTeks(b.id, dataSampai) ?? "";
      if (tanggalTeks == null) tanggalTeks = tanggalTerbitTeks(namaBerkas);
      if (read.ok && read.base64 && namaBerkas) {
        const bytes = base64KeBytes(read.base64);
        const magicOk = bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
        if (magicOk && bytes.length === read.bytes) {
          const key = `laporan-pdf/${namaBerkas}`;
          const head = await ctx.blobs.head(key);
          if (!head || head.sizeBytes !== bytes.length) {
            await ctx.blobs.put(key, bytes, { contentType: "application/pdf" });
          }
          urlUnduh = await ctx.blobs.getUrl(key);
          ukuranBytes = bytes.length;
        }
      }
    } catch {
      urlUnduh = null;
    }
    berkas.push({ id: b.id, label: b.label, periodeTeks, namaBerkas, ukuranBytes, urlUnduh, dataSampai, syncId });
  }
  return {
    tersedia: berkas.length === 3 && berkas.every((b) => b.urlUnduh != null),
    tanggalTeks: tanggalTeks ?? "—",
    catatan: LAPORAN_PDF_INFO.catatan,
    berkas,
  };
}
export { laporanPdfUnduhanShape } from "./leaf";
