// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 25 dari 27; perilaku identik, hanya struktur berkas.
import { type Ctx } from "@hatch/space-sdk";


import * as schema from "../schema";

import { SHARED_CONTRACTS } from "../sharedContracts";

import { MONTHS_ID, pad2 } from "./libS24";


// Mengembalikan parameter CLI query_history.py bila pertanyaan butuh Layer 3,
// atau null bila cukup dijawab dari Layer 1/Layer 2/rekor yang sudah dimuat.
export function detectHistoryParams(
  question: string,
  rangeStart: string | null,
  rangeEnd: string | null,
  monthlyMonths: string[],
): string | null {
  const q = question.toLowerCase();
  const endYear = rangeEnd ? Number(rangeEnd.slice(0, 4)) : 2026;

  // Tanggal ISO eksplisit: 2026-10-05
  const isoMatch = q.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  let explicitDate: string | null = isoMatch ? `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}` : null;

  // "5 oktober 2026" / "5 oktober"
  if (!explicitDate) {
    const m = q.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|sep|okt|nov|des)\b(?:\s+(20\d{2}))?/);
    if (m) {
      const mon = MONTHS_ID[m[2] ?? ""];
      if (mon) explicitDate = `${m[3] ?? String(endYear)}-${pad2(mon)}-${pad2(Number(m[1]))}`;
    }
  }

  if (explicitDate && rangeStart && rangeEnd && (explicitDate < rangeStart || explicitDate > rangeEnd)) {
    if (q.includes("aktivitas") || q.includes("olahraga") || q.includes("lari") || q.includes("tenis")) {
      return `--activities-on ${explicitDate}`;
    }
    return `--date ${explicitDate}`;
  }
  if (explicitDate) return null; // tanggal di dalam 14 hari → Layer 1 cukup

  // Gelombang 4 butir 4 + Gelombang 5: pemicu WAJIB jembatan Lapisan 3
  // dari aiGuardrails.jembatanLapisan3.pemicuWajib — perute WAJIB
  // mengenali pemicu ini dan menjalankan jembatan query_history.py.
  const bulanPertama = monthlyMonths.length ? [...monthlyMonths].sort()[0] : (rangeStart ? rangeStart.slice(0, 7) : "2026-10");
  const awalRiwayat = `${bulanPertama}-01`;
  const tebakMetrikTren = (): string => {
    if (q.includes("tidur") && q.includes("skor")) return "sleep_score";
    if (q.includes("tidur")) return "sleep_hours";
    if (q.includes("hrv")) return "hrv";
    if (q.includes("istirahat") || q.includes("resting")) return "resting_hr";
    if (q.includes("stres")) return "stress";
    return "steps";
  };
  const tebakMetrikRange = (): string => {
    if (q.includes("tidur") && q.includes("skor")) return "sleep-score";
    if (q.includes("tidur")) return "sleep";
    if (q.includes("hrv")) return "hrv";
    if (q.includes("istirahat") || q.includes("resting")) return "resting-hr";
    if (q.includes("stres")) return "stress";
    if (q.includes("body battery") || q.includes("baterai")) return "body-battery";
    return "steps";
  };
  const tebakKunciRekor = (): string => {
    if (q.includes("tidur") && q.includes("skor")) return "sleep-score";
    if (q.includes("tidur")) return "sleep";
    if (q.includes("hrv")) return "hrv";
    if (q.includes("istirahat") || q.includes("resting")) return "resting-hr";
    if (q.includes("stres")) return "stress";
    if (q.includes("body battery") || q.includes("baterai")) return "body-battery";
    return "steps";
  };
  if (q.includes("bulan lalu") && rangeEnd) {
    // "bulan lalu" -> --month bulan sebelumnya dari akhir snapshot.
    const y = Number(rangeEnd.slice(0, 4));
    const m = Number(rangeEnd.slice(5, 7));
    const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad2(m - 1)}`;
    return `--month ${prev}`;
  }
  if (q.includes("kapan terakhir") && rangeEnd) {
    // "kapan terakhir" -> pencarian tanggal terakhir kondisi dari
    // keluaran harian --range sepanjang riwayat (median + daysWithData
    // bentuk baru; tanggal terakhir dibaca model dari deret hasil).
    return `--range ${awalRiwayat} ${rangeEnd} --metric ${tebakMetrikRange()}`;
  }
  if (q.includes("bandingkan") && rangeEnd) {
    return `--banding ${tebakMetrikTren()} ${explicitDate ?? rangeEnd}`;
  }
  if ((q.includes("tren") || q.includes("perkembangan")) && rangeEnd) {
    return `--tren ${tebakMetrikTren()} ${awalRiwayat} ${rangeEnd}`;
  }
  if (q.includes("tahun ini") && rangeEnd) {
    return `--range ${rangeEnd.slice(0, 4)}-01-01 ${rangeEnd} --metric ${tebakMetrikRange()}`;
  }
  if (q.includes("sepanjang waktu") || q.includes("rekor")) {
    return `--records`;
  }
  if (q.includes("terbaik")) return `--best ${tebakKunciRekor()}`;
  if (q.includes("terburuk")) return `--worst ${tebakKunciRekor()}`;

  // Bulan spesifik: "oktober 2026", "bulan oktober", "bulan lalu tidak dipakai di sini"
  const monthMatch = q.match(/\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b(?:\s+(20\d{2}))?/);
  if (monthMatch) {
    const mon = MONTHS_ID[monthMatch[1] ?? ""];
    if (mon) {
      let year = monthMatch[2] ? Number(monthMatch[2]) : endYear;
      if (!monthMatch[2] && rangeEnd && mon > Number(rangeEnd.slice(5, 7))) year = endYear - 1;
      const ym = `${year}-${pad2(mon)}`;
      if (!monthlyMonths.includes(ym)) return `--month ${ym}`;
    }
  }
  return null;
}

export async function spawnHistoryQuery(ctx: Ctx, question: string, params: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const id = `hq-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  const now = new Date();
  await db.insert(schema.historyQueries).values({
    id, question, params, status: "pending", resultJson: null, answer: null, createdAt: now, updatedAt: now,
  });
  const res = await ctx.agent.spawnTask(
    [
      "Jalankan SATU query ke database historis Garmin (Layer 3) untuk Space gayuh-biolab-graph.",
      "Langkah persis:",
      `1. Jalankan: python3 ~/workspace/garmin_base_graph/query_history.py ${params} — perintah ini membaca database SQLite ~/workspace/garmin_base_graph/history.db (data Garmin lengkap sejak 2026-10-01) dan mencetak JSON ke stdout. Jangan pernah meminta, menampilkan, atau menyimpan API key/token di mana pun.`,
      "2. Ambil SELURUH output JSON dari perintah itu persis apa adanya (jangan diubah, dibulatkan, atau diringkas).",
      `3. Panggil action saveHistoryResult milik Space ini dengan requestId persis "${id}" dan resultJson = string JSON lengkap dari langkah 2.`,
      "Jika perintah gagal total, tetap panggil saveHistoryResult dengan resultJson berisi JSON: {\"found\": false, \"note\": \"Query historis gagal dijalankan.\"} dan requestId yang sama.",
    ].join("\n"),
    { expectsAction: "saveHistoryResult", dedupeKey: `garmin-history-${id}` },
  );
  if (!res.ok) return null;
  return id;
}

// ---------- Gelombang 5 (D87-G): Pemeriksa Angka pasca-jawaban ----------
// Implementasi deterministik yang SETARA dengan modul pipeline
// ~/workspace/garmin_base_graph/cek_angka.py (fungsi murni
// periksa_jawaban), mengikuti sumber Python itu PERSIS: leksikon
// metrik, pola angka/tanggal Bahasa Indonesia, toleransi 0,5 x
// 10^-desimal tampil (+0,01 untuk tidur), vonis
// cocok/dikoreksi/diblokir/takTertelusur, koreksi deterministik ke
// nilai data format Indonesia, blokir klausa rekor/lab melenceng,
// lab saat healthRecords kosong selalu diblokir menjadi "belum
// tercatat", metrik yang tidak diekspos Garmin diblokir, sisanya
// berlabel "(tidak dapat dipastikan dari data)". Penyimpangan
// implementasi (proses Python tidak dijalankan dari runtime Space;
// pemeriksa yang sama diwujudkan sebagai kode server) dicatat
// TERBUKA di DATA-PLAN.md. Aturan TIDAK dilemahkan dalam keadaan
// apa pun. GAGAL-TERTUTUP: wrapper terapkanCekAngka menahan jawaban
// berangka bila pemeriksa gagal jalan.
export interface CekKontrakBersama {
  versi: string;
  leksikon: [string, string][];
  kataRekor: string[];
  kataNegasiSitasi: string[];
  kandidatArah: string[];
  pasanganArahP: [string, string][];
  kataPerbandingan: string[];
  penandaKlaimLiteratur: string[];
  konsepSitasi: Record<string, string>;
  teksArahMelenceng: string;
  teksSitasiDitahan: string;
  registriSitasi: Record<string, { kode: string; konsep: Record<string, string[]> }>;
}

export const CEK_KONTRAK = SHARED_CONTRACTS.cekAngka as unknown as CekKontrakBersama;

export const CEK_VERSI_PEMERIKSA: string = CEK_KONTRAK.versi;

export const CEK_MAKS_KARAKTER = 8000;

export const CEK_MAKS_ANGKA = 60;

export const CEK_BULAN_ID: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
  juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
};

export const CEK_BULAN_SINGKAT: Record<number, string> = {
  1: "Jan", 2: "Feb", 3: "Mar", 4: "Apr", 5: "Mei", 6: "Jun",
  7: "Jul", 8: "Agu", 9: "Sep", 10: "Okt", 11: "Nov", 12: "Des",
};

// WP-2 (D171-G): leksikon DIKONSUMSI dari kontrak bersama
// terbangkitkan (shared_contracts.json, sumber cek_angka.py
// pipeline) — bukan salinan manual lagi.
export const CEK_LEKSIKON: [RegExp, string][] =
  CEK_KONTRAK.leksikon.map(
    ([pola, nama]) => [new RegExp(pola), nama] as [RegExp, string]);

export const CEK_KATA_REKOR: string[] = [...CEK_KONTRAK.kataRekor];

// ---- WP-2 cek-angka v4: arah pola W/P + sitasi bernegasi ----
// Seluruh leksikon di bawah ini berasal dari kontrak bersama
// (SHARED_CONTRACTS.cekAngka) — cermin persis cek_angka.py v4.
export const CEK_KANDIDAT_ARAH: string[] = [...CEK_KONTRAK.kandidatArah];

export const CEK_PASANGAN_ARAH: [string, string][] =
  CEK_KONTRAK.pasanganArahP.map(([a, b]) => [a, b] as [string, string]);

export const CEK_KATA_NEGASI_SITASI: string[] = [...CEK_KONTRAK.kataNegasiSitasi];

export const CEK_PENANDA_LITERATUR: string[] = [...CEK_KONTRAK.penandaKlaimLiteratur];

export const CEK_KONSEP_SITASI: Record<string, RegExp> = Object.fromEntries(
  Object.entries(CEK_KONTRAK.konsepSitasi).map(
    ([k, pola]) => [k, new RegExp(pola)]));

export const CEK_REGISTRI_SITASI = new Map(
  Object.entries(CEK_KONTRAK.registriSitasi).map(([kode, r]) => [kode, r]));

export const CEK_TEKS_ARAH_MELENCENG: string = CEK_KONTRAK.teksArahMelenceng;

export const CEK_TEKS_SITASI_DITAHAN: string = CEK_KONTRAK.teksSitasiDitahan;

export function cekArahResmiKalimat(kalimat: string, tandaAcuan: number): [string, number] | null {
  const rendah = kalimat.toLowerCase();
  let terbaik: [number, string] | null = null;
  for (const kata of CEK_KANDIDAT_ARAH) {
    const pos = rendah.indexOf(kata);
    if (pos >= 0 && (terbaik == null || pos < terbaik[0])) terbaik = [pos, kata];
  }
  if (terbaik == null) return null;
  const kata = terbaik[1];
  for (const [a, b] of CEK_PASANGAN_ARAH) {
    if (kata === a || kata === b) {
      const pasangan = kata === a ? b : a;
      return [pasangan, tandaAcuan < 0 ? 1 : -1];
    }
  }
  return null;
}

export function cekPasangArahPola(idx: CekIndeks, id: string, kalimatResmi: string, rho: number | null, asal: string): void {
  if (rho != null) {
    const arah = cekArahResmiKalimat(kalimatResmi, rho);
    if (arah) {
      idx.set(cekKunci("arah_kode", id), [0, arah[0]]);
      idx.set(cekKunci("arah_tanda", id), [arah[1], asal]);
    }
  }
}

// Vonis kalimat untuk arah pola: "melenceng" bila arah yang
// diklaim berlawanan kalimat resmi pola yang dirujuk.
export function cekPeriksaArahKalimat(kalimat: string, idx: CekIndeks): string | null {
  const mId = /\b([WP]\d+[a-z]?)\b/.exec(kalimat);
  if (!mId) return null;
  const id = mId[1] ?? "";
  const kodeE = idx.get(cekKunci("arah_kode", id));
  const tandaE = idx.get(cekKunci("arah_tanda", id));
  if (!kodeE || !tandaE) return null;
  const kodeLawan = kodeE[1];
  const lawan = CEK_PASANGAN_ARAH.find(([a, b]) => a === kodeLawan || b === kodeLawan);
  if (!lawan) return null;
  const kodeResmi = lawan[0] === kodeLawan ? lawan[1] : lawan[0];
  const rendah = kalimat.toLowerCase();
  const tandaRho = tandaE[0];
  if ((rendah.includes("positif") && tandaRho < 0) || (rendah.includes("negatif") && tandaRho > 0)) {
    return "melenceng";
  }
  const memuat = (kata: string) => new RegExp(`\\b${kata}\\b`).test(rendah);
  if (memuat(kodeLawan) && !memuat(kodeResmi)) return "melenceng";
  return null;
}

// Pemeriksa sitasi per kalimat (v4): sitasi tak dikenal / tanpa
// irisan konsep / bernegasi terhadap kesimpulan paper -> ditahan.
export function cekPeriksaSitasiKalimat(kalimat: string): string | null {
  const rendah = kalimat.toLowerCase();
  const mKode = /\[\s*([A-Z]\d{2}|S\d)\b/.exec(kalimat);
  if (mKode) {
    const entri = CEK_REGISTRI_SITASI.get(mKode[1] ?? "");
    if (!entri) return "sitasi tidak dikenal di registri bersama";
    let irisan = 0;
    for (const [konsep, himpunan] of Object.entries(entri.konsep)) {
      const pola = CEK_KONSEP_SITASI[konsep];
      if (pola && himpunan.some((k) => pola.test(k)) && pola.test(rendah)) irisan += 1;
    }
    if (irisan === 0) return "sitasi tanpa irisan konsep dengan kalimat";
    if (CEK_KATA_NEGASI_SITASI.some((k) => rendah.includes(k))) {
      return "berlawanan (negasi) terhadap kesimpulan paper";
    }
    return null;
  }
  if (CEK_PENANDA_LITERATUR.some((p) => rendah.includes(p))) {
    return "klaim literatur tanpa sitasi terdaftar";
  }
  return null;
}

export const CEK_POLA_TANGGAL = /(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/gi;

export const CEK_POLA_BULAN = /\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/gi;

export const CEK_POLA_ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g;

export const CEK_POLA_ANGKA = /[-+−]?(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+|\d+)/g;

export const CEK_POLA_PISAH_KLAUSA = /,(?!\d)|;|\s+dan\s+/g;

export const CEK_POLA_PISAH_KALIMAT = /(?<=[.!?])\s+/;

export type CekSnap = Record<string, unknown>;

export function cekRec(v: unknown): Record<string, unknown> {
  return v != null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function cekNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function cekParseAngkaId(token: string): number {
  return parseFloat(token.replace(/−/g, "-").replace(/\./g, "").replace(",", "."));
}

export function cekDesimalDitampilkan(token: string): number {
  return token.includes(",") ? (token.split(",")[1]?.length ?? 0) : 0;
}

export function cekFmtId(v: number, desimal = 0): string {
  const s = v.toFixed(desimal);
  const [bulat, pecahan] = s.split(".");
  const ribuan = (bulat ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return desimal > 0 ? `${ribuan},${pecahan ?? ""}` : ribuan;
}

export function cekIsoDari(m: RegExpMatchArray): string {
  const bln = CEK_BULAN_ID[(m[2] ?? "").toLowerCase()] ?? 0;
  return `${m[3]}-${String(bln).padStart(2, "0")}-${String(Number(m[1])).padStart(2, "0")}`;
}

export function cekTanggalDariAsof(asof: unknown): Date | null {
  if (typeof asof !== "string") return null;
  const d = new Date(`${asof.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function cekIsoDariDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const CEK_PETA_REKOR: Record<string, string> = {
  "Tidur terpendek": "tidur_jam", "Tidur terpanjang": "tidur_jam",
  "Skor tidur terendah": "skor_tidur", "Skor tidur tertinggi": "skor_tidur",
  "HRV malam terendah": "hrv", "HRV malam tertinggi": "hrv",
  "Langkah terbanyak sehari": "langkah", "Langkah tersedikit sehari": "langkah",
  "Detak jantung istirahat terendah": "rhr", "Detak jantung istirahat tertinggi": "rhr",
  "Body Battery maks terendah": "bb_maks", "Body Battery maks tertinggi": "bb_maks",
  "Stres rata-rata tertinggi": "stres",
};

export const CEK_PETA_BULANAN: Record<string, string> = {
  hrvMedian: "hrv", rhrMedian: "rhr", sleepMedian: "tidur_jam",
  sleepScoreMedian: "skor_tidur", stressMedian: "stres",
  stepsMedian: "langkah", respirasiTidurMedian: "respirasi_tidur",
};

export const CEK_PETA_BASELINE: Record<string, string> = {
  hrv: "hrv", rhr: "rhr", tidur: "tidur_jam", stres: "stres",
  respirasi: "respirasi_tidur",
};

export type CekIndeks = Map<string, [number, string]>;

export function cekKunci(metrik: string, kunci: string): string {
  return `${metrik}${kunci}`;
}

export function bangunIndeksCek(snap: CekSnap): CekIndeks {
  const idx: CekIndeks = new Map();
  const pasang = (metrik: string, kunci: string, nilai: unknown, blok: string) => {
    const n = cekNum(nilai);
    if (n == null || idx.has(cekKunci(metrik, kunci))) return;
    idx.set(cekKunci(metrik, kunci), [n, blok]);
  };
  const days = Array.isArray(snap.days) ? snap.days : [];
  for (const draw of days) {
    const d = cekRec(draw);
    const tgl = typeof d.date === "string" ? d.date : null;
    if (!tgl) continue;
    pasang("hrv", tgl, d.hrvLastNightAvg, "days");
    pasang("rhr", tgl, d.restingHeartRate, "days");
    pasang("langkah", tgl, d.steps, "days");
    pasang("stres", tgl, d.stressAvg, "days");
    pasang("skor_tidur", tgl, d.sleepScore, "days");
    pasang("bb_terakhir", tgl, d.bodyBatteryLatest, "days");
    pasang("bb_maks", tgl, d.bodyBatteryMax, "days");
    pasang("bb_terisi", tgl, d.bodyBatteryCharged, "days");
    pasang("respirasi_tidur", tgl, d.respirasiTidur, "days");
    if (cekNum(d.sleepSeconds) != null) pasang("tidur_jam", tgl, (d.sleepSeconds as number) / 3600, "days");
    if (cekNum(d.distanceMeters) != null) pasang("jarak_km", tgl, (d.distanceMeters as number) / 1000, "days");
    pasang("kalori", tgl, d.caloriesTotal, "days");
  }
  const ag = cekRec(snap.atAGlance);
  const tglAg = typeof ag.date === "string" ? ag.date : null;
  if (tglAg) {
    pasang("rhr", tglAg, cekRec(ag.heartRate).resting, "atAGlance");
    const bb = cekRec(ag.bodyBattery);
    pasang("bb_terakhir", tglAg, bb.current, "atAGlance");
    pasang("bb_maks", tglAg, bb.highest, "atAGlance");
    pasang("langkah", tglAg, cekRec(ag.steps).total, "atAGlance");
    pasang("stres", tglAg, cekRec(ag.stress).avg, "atAGlance");
    const ss = cekRec(ag.sleepScore);
    pasang("skor_tidur", tglAg, ss.score, "atAGlance");
    if (cekNum(ss.durationSeconds) != null) pasang("tidur_jam", tglAg, (ss.durationSeconds as number) / 3600, "atAGlance");
    pasang("hrv", tglAg, cekRec(ag.hrvStatus).lastNightAvg, "atAGlance");
  }
  const kompak = typeof snap.dailyHistoryCompact === "string" ? snap.dailyHistoryCompact : "";
  for (const baris of kompak.split("\n").slice(1)) {
    const sel = baris.split("|");
    if (sel.length < 6) continue;
    const tgl = (sel[0] ?? "").trim();
    const kolom: Record<string, string | undefined> = {
      hrv: sel[1], rhr: sel[2], tidur_jam: sel[3], skor_tidur: sel[4], stres: sel[5],
    };
    for (const [metrik, mentahRaw] of Object.entries(kolom)) {
      const mentah = (mentahRaw ?? "").trim();
      if (mentah === "" || mentah === "-") continue;
      const n = parseFloat(mentah.replace(",", "."));
      if (Number.isFinite(n)) pasang(metrik, tgl, n, "dailyHistoryCompact");
    }
  }
  const records = cekRec(snap.layers).allTimeRecords;
  if (Array.isArray(records)) {
    for (const rraw of records) {
      const r = cekRec(rraw);
      const metrik = typeof r.label === "string" ? CEK_PETA_REKOR[r.label] : undefined;
      if (metrik && typeof r.date === "string") pasang(metrik, r.date, r.value, "layers.allTimeRecords");
    }
  }
  const monthly = Array.isArray(snap.monthlyAggregates) ? snap.monthlyAggregates : [];
  for (const mraw of monthly) {
    const m = cekRec(mraw);
    if (typeof m.month !== "string") continue;
    for (const [field, metrik] of Object.entries(CEK_PETA_BULANAN)) {
      pasang(metrik, `bulan:${m.month}`, m[field], "monthlyAggregates");
    }
  }
  const metrikBase = cekRec(cekRec(snap.baselines).metrik);
  for (const [nama, mraw] of Object.entries(metrikBase)) {
    const metrik = CEK_PETA_BASELINE[nama];
    if (metrik && mraw != null && typeof mraw === "object") {
      pasang(metrik, "kebiasaan", (mraw as Record<string, unknown>).baseline, "baselines");
    }
  }
  const f03 = cekRec(cekRec(snap.fiturGelombang1).f03HutangTidurPeluruhan);
  if (typeof f03.tanggal === "string") pasang("hutang_tidur", f03.tanggal, f03.hutangJam, "fiturGelombang1");
  const strain = cekRec(snap.physicalStrainNeuralRecovery);
  if (typeof strain.target === "string") pasang("acwr", strain.target, strain.acwr, "physicalStrainNeuralRecovery");
  // WP-2 v4: pola W (blok polaWawasan snapshot) — kekuatan
  // bertanda & absolut, jumlah pasangan, arah resmi dari kalimat.
  const blokW = cekRec(snap.polaWawasan);
  for (const praw of (Array.isArray(blokW.pola) ? blokW.pola : [])) {
    const po = cekRec(praw);
    const id = typeof po.id === "string" ? po.id : null;
    const rho = cekNum(po.kekuatan);
    if (!id) continue;
    if (rho != null) {
      idx.set(cekKunci("kekuatan_pola", id), [Math.abs(rho), "polaWawasan"]);
      idx.set(cekKunci("kekuatan_pola_tanda", id), [rho, "polaWawasan"]);
    }
    const np = cekNum(po.jumlahPasangan);
    if (np != null) idx.set(cekKunci("pasangan_pola", id), [np, "polaWawasan"]);
    if (typeof po.kalimat === "string") cekPasangArahPola(idx, id, po.kalimat, rho, "polaWawasan");
  }
  // Pola P (blok penghubungKejadian snapshot): bentuk tersimpan
  // Space hanya {id, kutipan} — arah resmi + jumlah pasangan dari
  // kutipan; kekuatan P lengkap tiba lewat konteks chat.
  const blokPk = cekRec(snap.penghubungKejadian);
  for (const praw of (Array.isArray(blokPk.pola) ? blokPk.pola : [])) {
    const po = cekRec(praw);
    const id = typeof po.id === "string" ? po.id : null;
    const kutipan = typeof po.kutipan === "string" ? po.kutipan : "";
    if (!id) continue;
    const mPas = /dari\s+(\d+)\s+pasangan/.exec(kutipan);
    if (mPas) idx.set(cekKunci("pasangan_pola", id), [Number(mPas[1]), "penghubungKejadian"]);
    const rho = cekNum(po.kekuatan);
    if (rho != null) {
      idx.set(cekKunci("kekuatan_pola", id), [Math.abs(rho), "penghubungKejadian"]);
      idx.set(cekKunci("kekuatan_pola_tanda", id), [rho, "penghubungKejadian"]);
    }
    // Tanda rho P tidak tersimpan di blok Space; arah dari kutipan
    // dinilai dengan tanda netral lewat pasangan kata arah saja:
    // cekPeriksaArahKalimat memakai arah_tanda bila ada.
    if (rho != null && kutipan) cekPasangArahPola(idx, id, kutipan, rho, "penghubungKejadian");
  }
  return idx;
}
