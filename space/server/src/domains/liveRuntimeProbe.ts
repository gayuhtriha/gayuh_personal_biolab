// D186-G — Cek Kesehatan Runtime Space (Hidup): probe ramping yang dieksekusi
// segar di konteks runtime Space tiap action runLiveRuntimeProbe dipicu; hasil
// disimpan ke Diagnostik (field liveProbe) dengan ranAt nyata. Penutup mekanis
// E-31 sesudah WP-5/D174-G: BUKAN suite AG (tests/spaceSuite.ts tetap di luar
// bundel produksi), melainkan cek hidup setara maksud AG65/AG68: (a) db —
// kesehatan baca app.db & tabel inti; (b) snapshot — snapshot v10 termuat
// (skema 10, 62 kunci, blok perangkat + blok peta panas detak per jam) —
// diselaraskan D189-G Bagian 3b; (c) laporan — penunjuk laporan_terbaru.json
// vs ketiga PDF hidup (terbaca, magic %PDF-, ukuran & SHA cocok penunjuk —
// perbandingan byte/SHA dikerjakan handler readReportPdf yang sama dengan
// AG68); (d) kontrak — keselarasan versi sharedContracts; (e) D191-G Bagian 3
// — backup: status cadangan GitHub dari status_backup_github.json, dibaca
// lewat jalur privileged yang SAMA (readGarminFile, daftar putih, tanpa
// kredensial). Satu cek FAIL => hasil keseluruhan gagal jujur (lulus=false);
// cek backup hanya PASS/WARN — WARN-nya informatif dan TIDAK menggagalkan
// kelulusan (semantik lulus memang berbasis FAIL, jadi logika kelulusan TIDAK
// berubah ronde ini). Modul ini TIDAK PERNAH melempar: kegagalan baca menjadi
// cek FAIL beralasan (khusus backup: WARN jujur). Penilai murni (nilaiCek*)
// dipisah dari pengumpul agar bun test menilai tanpa runtime.
import { type Ctx } from "@hatch/space-sdk";
import { asc } from "drizzle-orm";
import * as schema from "../schema";
import { privileged } from "@space/privileged";
import { SHARED_CONTRACTS } from "../sharedContracts";
import { FIKSTUR_KONTRAK, masalahSnapshotTerhadapFikstur } from "../lib/libS19";
import type { LiveProbe, LiveProbeCheck } from "../lib/libS19";
import { readDiagnostics } from "../lib/libS21";

// D189-G: snapshot skema v10 = 62 kunci tingkat atas (jangkar A2); pipeline menambah kunci => probe FAIL jujur — naikkan pin ini pada ronde yang sama.
const JUMLAH_KUNCI_SNAPSHOT_V10 = 62;
const FORMAT_LAPORAN = ["mingguan", "bulanan", "dokter"] as const;
type FormatLaporan = (typeof FORMAT_LAPORAN)[number];
const LABEL_FORMAT: Record<FormatLaporan, string> = { mingguan: "Laporan 7 Hari", bulanan: "Laporan Sebulan", dokter: "Ringkasan Dokter" };

export interface MasukanDb {
  galat: string | null; jumlahBarisHarian: number; tanggalPertama: string | null; tanggalTerakhir: string | null;
  meta: { schemaVersion: number | null; rangeStart: string; rangeEnd: string; ownerFullName: string } | null; adaBarisDiagnostik: boolean; adaLayers: boolean; adaInsights: boolean;
}
export interface MasukanSnapshot { ok: boolean; isi: Record<string, unknown> | null; galat: string | null }
export interface HasilBacaPdf { ok: boolean; base64: string | null; bytes: number; sha256: string | null; berkas: string | null; data_sampai: string | null; sync_id: number | null; error: string | null }
export type MasukanLaporan = Record<FormatLaporan, HasilBacaPdf>;
export interface MasukanKontrak { ok: boolean; isi: unknown; galat: string | null }
// D191-G: masukan cek cadangan — isi mentah berkas status (objek JSON {waktuPush,
// hashMain, hashStateLengkap, jumlahBerkas, lolosPindaiToken, status, pesan}).
export interface MasukanBackup { ok: boolean; isi: unknown; galat: string | null }
export interface ProbeMasukan { db: MasukanDb; snapshot: MasukanSnapshot; laporan: MasukanLaporan; kontrak: MasukanKontrak; backup: MasukanBackup; asOfTersimpan: string | null }

function cek(id: LiveProbeCheck["id"], nama: string, status: LiveProbeCheck["status"], detail: string): LiveProbeCheck { return { id, nama, status, detail }; }

// D188-G (Bagian 3a): bedakan dua sumber identitas jam — blok perangkat (hasil
// pindaian jam, by design "menunggu" — F-1) vs config.profil_perangkat. Hanya
// TERISI vs KOSONG dari data; "terisi" = nama DAN firmware string tak-kosong.
function keteranganProfilPengguna(isi: Record<string, unknown>): string {
  const cfg = isi.config as { profil_perangkat?: { nama_perangkat?: unknown; versi_firmware?: unknown } | null } | null;
  const p = cfg != null && typeof cfg === "object" ? cfg.profil_perangkat : null;
  const terisi = p != null && typeof p === "object" && typeof p.nama_perangkat === "string" && p.nama_perangkat.trim().length > 0 && typeof p.versi_firmware === "string" && p.versi_firmware.trim().length > 0;
  return terisi ? "profil pengguna: terisi" : "profil pengguna: kosong";
}

export function nilaiCekDb(m: MasukanDb): LiveProbeCheck {
  const nama = "Basis data aplikasi (app.db)";
  if (m.galat) return cek("db", nama, "FAIL", `Basis data tidak bisa dibaca: ${m.galat}`);
  if (!m.meta) return cek("db", nama, "FAIL", "Basis data bisa dibaca, tetapi belum ada snapshot yang termuat (tabel snapshot_meta kosong).");
  const tabel = `daily_health ${m.jumlahBarisHarian} baris, snapshot_meta ada, diagnostics ${m.adaBarisDiagnostik ? "ada" : "belum ada"}, layers ${m.adaLayers ? "ada" : "tidak ada"}, insights ${m.adaInsights ? "ada" : "tidak ada"}`;
  if (m.jumlahBarisHarian === 0) return cek("db", nama, "FAIL", `Tabel harian kosong (daily_health 0 baris) — ${tabel}.`);
  if (m.tanggalPertama !== m.meta.rangeStart || m.tanggalTerakhir !== m.meta.rangeEnd) {
    return cek("db", nama, "WARN", `Data harian ada (${m.jumlahBarisHarian} baris, ${m.tanggalPertama ?? "?"} s.d. ${m.tanggalTerakhir ?? "?"}) tetapi rentangnya tidak sama dengan rentang snapshot (${m.meta.rangeStart} s.d. ${m.meta.rangeEnd}) — ${tabel}.`);
  }
  if (!m.adaBarisDiagnostik || !m.adaLayers || !m.adaInsights) {
    return cek("db", nama, "WARN", `Data harian lengkap (${m.jumlahBarisHarian} baris) tetapi ada tabel pendukung yang kosong — ${tabel}.`);
  }
  return cek("db", nama, "PASS", `Basis data sehat — ${tabel}.`);
}

export function nilaiCekSnapshot(m: MasukanSnapshot, metaDb: MasukanDb["meta"], asOfTersimpan: string | null): LiveProbeCheck {
  const nama = "Snapshot kesehatan v10 yang termuat";
  if (!m.ok || m.isi == null) return cek("snapshot", nama, "FAIL", `Berkas snapshot tidak bisa dibaca: ${m.galat ?? "alasan tidak diketahui"}.`);
  const isi = m.isi;
  if (isi.schemaVersion !== FIKSTUR_KONTRAK.schemaVersionSnapshot) {
    return cek("snapshot", nama, "FAIL", `Versi skema snapshot ${String(isi.schemaVersion ?? "hilang")} bukan v${FIKSTUR_KONTRAK.schemaVersionSnapshot} — snapshot ini tidak cocok dengan kontrak Space.`);
  }
  const jumlahKunci = Object.keys(isi).length;
  if (jumlahKunci !== JUMLAH_KUNCI_SNAPSHOT_V10) {
    return cek("snapshot", nama, "FAIL", `Snapshot v10 membawa ${jumlahKunci} kunci tingkat atas, diduga ${JUMLAH_KUNCI_SNAPSHOT_V10} — kontrak berubah atau berkas rusak.`);
  }
  const masalah = masalahSnapshotTerhadapFikstur(isi);
  if (masalah.length > 0) return cek("snapshot", nama, "FAIL", `Blok wajib snapshot tidak lengkap: ${masalah.slice(0, 3).join("; ")}.`);
  const perangkat = isi.perangkat as { device_id?: unknown; status?: unknown } | null;
  if (perangkat == null || typeof perangkat !== "object") return cek("snapshot", nama, "FAIL", "Blok perangkat (jam) tidak ada di snapshot v10.");
  if (perangkat.device_id !== "3474922726") return cek("snapshot", nama, "FAIL", `Blok perangkat ada, tetapi ID perangkatnya ${String(perangkat.device_id ?? "kosong")}, bukan ID jam yang tercatat (3474922726).`);
  if (typeof perangkat.status !== "string" || perangkat.status.length === 0) return cek("snapshot", nama, "FAIL", "Blok perangkat ada, tetapi status perangkat kosong.");
  const peta = isi.petaPanasDetakJam as { ambangSkalaBpm?: unknown; lensa30Hari?: unknown; lensaSeluruhRiwayat?: unknown } | null;
  if (peta == null || typeof peta !== "object") return cek("snapshot", nama, "FAIL", "Blok peta panas detak per jam tidak ada di snapshot v10.");
  const amb = peta.ambangSkalaBpm;
  if (!Array.isArray(amb) || amb.length !== 3 || amb[0] !== 40 || amb[1] !== 75 || amb[2] !== 110) return cek("snapshot", nama, "FAIL", "Blok peta panas detak ada, tetapi ambang skala warnanya bukan [40, 75, 110] bpm.");
  const lensaOk = (v: unknown) => v != null && typeof v === "object" && !Array.isArray(v);
  if (!lensaOk(peta.lensa30Hari) || !lensaOk(peta.lensaSeluruhRiwayat)) return cek("snapshot", nama, "FAIL", "Blok peta panas detak ada, tetapi salah satu lensanya (30 hari / seluruh riwayat) hilang.");
  if (metaDb == null) return cek("snapshot", nama, "FAIL", "Berkas snapshot v10 sah, tetapi belum ada snapshot yang termuat di aplikasi (snapshot_meta kosong).");
  if (metaDb.schemaVersion !== FIKSTUR_KONTRAK.schemaVersionSnapshot) {
    return cek("snapshot", nama, "FAIL", `Snapshot yang termuat masih skema v${String(metaDb.schemaVersion ?? "?")}, sedangkan berkas terbaru v${FIKSTUR_KONTRAK.schemaVersionSnapshot} — hasil sinkron terbaru belum termuat.`);
  }
  const rentangBerkas = `${String(isi.rangeStart ?? "?")} s.d. ${String(isi.rangeEnd ?? "?")}`;
  if (metaDb.rangeStart !== isi.rangeStart || metaDb.rangeEnd !== isi.rangeEnd) {
    return cek("snapshot", nama, "WARN", `Snapshot v10 sah (${jumlahKunci} kunci, perangkat ${perangkat.device_id}), tetapi rentang yang termuat (${metaDb.rangeStart} s.d. ${metaDb.rangeEnd}) berbeda dengan berkas (${rentangBerkas}) — kemungkinan hasil terbaru belum termuat. Pindaian jam: ${perangkat.status}; ${keteranganProfilPengguna(isi)}.`);
  }
  if (typeof isi.asOf === "string" && asOfTersimpan != null && isi.asOf !== asOfTersimpan) {
    return cek("snapshot", nama, "WARN", `Snapshot v10 sah (${jumlahKunci} kunci, perangkat ${perangkat.device_id}), tetapi waktu terbit berkas (${isi.asOf}) berbeda dengan yang termuat (${asOfTersimpan}) — kemungkinan hasil terbaru belum termuat. Pindaian jam: ${perangkat.status}; ${keteranganProfilPengguna(isi)}.`);
  }
  return cek("snapshot", nama, "PASS", `Snapshot v10 termuat: ${jumlahKunci} kunci, blok perangkat ada (ID ${perangkat.device_id}, status ${perangkat.status}), blok peta panas detak ada, rentang ${rentangBerkas}. Status perangkat di atas adalah hasil pindaian jam; ${keteranganProfilPengguna(isi)}.`);
}

export function nilaiCekLaporan(m: MasukanLaporan): LiveProbeCheck {
  const nama = "Laporan PDF (penunjuk vs berkas)";
  const gagal: string[] = [];
  const peringatan: string[] = [];
  const ringkas: string[] = [];
  let syncIdBersama: number | null = null;
  for (const f of FORMAT_LAPORAN) {
    const b = m[f];
    const label = LABEL_FORMAT[f];
    if (!b.ok) { gagal.push(`${label}: tidak terbaca (${b.error ?? "alasan tidak diketahui"})`); continue; }
    if (b.bytes <= 0) { gagal.push(`${label}: berkas kosong (0 byte)`); continue; }
    if (b.sha256 == null || !/^[0-9a-f]{64}$/.test(b.sha256)) { gagal.push(`${label}: sidik SHA-256 tidak sah`); continue; }
    if (b.base64 == null || !b.base64.startsWith("JVBERi0")) { gagal.push(`${label}: isi berkas bukan PDF (awalan %PDF- tidak ditemukan)`); continue; }
    if (!b.berkas) { gagal.push(`${label}: nama berkas tidak tercatat di penunjuk`); continue; }
    if (b.data_sampai == null || !/^\d{4}-\d{2}-\d{2}$/.test(b.data_sampai)) { gagal.push(`${label}: tanggal batas data tidak sah`); continue; }
    if (b.sync_id == null || b.sync_id <= 0) { gagal.push(`${label}: nomor sinkron tidak sah`); continue; }
    if (syncIdBersama == null) syncIdBersama = b.sync_id;
    else if (syncIdBersama !== b.sync_id) peringatan.push(`${label} memakai sinkron #${b.sync_id}, sedangkan format lain #${syncIdBersama}`);
    ringkas.push(`${label} ${b.bytes.toLocaleString("id-ID")} byte, sinkron #${b.sync_id}`);
  }
  if (gagal.length > 0) return cek("laporan", nama, "FAIL", `Penunjuk laporan tidak cocok dengan berkas PDF: ${gagal.join("; ")}.`);
  if (peringatan.length > 0) return cek("laporan", nama, "WARN", `Ketiga PDF terbaca, tetapi nomor sinkronnya tidak sama — ${peringatan.join("; ")}. (${ringkas.join("; ")})`);
  return cek("laporan", nama, "PASS", `Ketiga PDF terbaca & cocok dengan penunjuk: ${ringkas.join("; ")}.`);
}

export function nilaiCekKontrak(m: MasukanKontrak): LiveProbeCheck {
  const nama = "Kontrak bersama (sharedContracts)";
  const versiBawaan = (SHARED_CONTRACTS as { versiKontrak?: unknown }).versiKontrak;
  if (!m.ok || m.isi == null) return cek("kontrak", nama, "FAIL", `Kontrak bersama tidak bisa dibaca: ${m.galat ?? "alasan tidak diketahui"}.`);
  if (typeof m.isi !== "object" || Array.isArray(m.isi)) return cek("kontrak", nama, "FAIL", "Kontrak bersama bukan objek JSON yang sah.");
  const versi = (m.isi as { versiKontrak?: unknown }).versiKontrak;
  if (typeof versi !== "number") return cek("kontrak", nama, "FAIL", "Kontrak bersama tidak memuat versiKontrak.");
  if (versi !== versiBawaan) {
    return cek("kontrak", nama, "FAIL", `Versi kontrak pipeline (v${versi}) tidak sama dengan kontrak bawaan Space (v${String(versiBawaan ?? "?")}) — aturan bersama berubah.`);
  }
  return cek("kontrak", nama, "PASS", `Kontrak bersama selaras: versiKontrak v${versi} sama dengan kontrak bawaan Space.`);
}

// D191-G Bagian 3: cek cadangan GitHub — TIDAK PERNAH FAIL. Berkas status
// belum ada / status "belum-terkonfigurasi" => WARN jujur (push perdana
// menunggu token); "sukses" => PASS + waktu push, sidik singkat (hash)
// main & cadangan lengkap, jumlah berkas; "gagal"/"peringatan" => WARN
// informatif memuat pesan status apa adanya. Hash = sidik versi singkat.
export function nilaiCekBackup(m: MasukanBackup): LiveProbeCheck {
  const nama = "Cadangan GitHub";
  if (!m.ok || m.isi == null || typeof m.isi !== "object" || Array.isArray(m.isi)) return cek("backup", nama, "WARN", "Cadangan belum terkonfigurasi — berkas status cadangan belum ada; push perdana (pengiriman pertama ke GitHub) menunggu token dimasukkan.");
  const s = m.isi as { waktuPush?: unknown; hashMain?: unknown; hashStateLengkap?: unknown; jumlahBerkas?: unknown; status?: unknown; pesan?: unknown };
  const status = typeof s.status === "string" ? s.status : null;
  const pesan = typeof s.pesan === "string" && s.pesan.trim().length > 0 ? s.pesan : null;
  if (status == null || status === "belum-terkonfigurasi") return cek("backup", nama, "WARN", `Cadangan belum terkonfigurasi — push perdana menunggu token dimasukkan.${pesan ? ` Catatan: ${pesan}` : ""}`);
  if (status === "sukses") {
    const singkat = (v: unknown) => (typeof v === "string" && v.length > 0 ? v.slice(0, 7) : "—");
    const waktu = typeof s.waktuPush === "string" && s.waktuPush.length > 0 ? s.waktuPush : "waktu tidak tercatat";
    const jumlah = typeof s.jumlahBerkas === "number" ? `${s.jumlahBerkas} berkas` : "jumlah berkas tidak tercatat";
    return cek("backup", nama, "PASS", `Cadangan terakhir berhasil terkirim: push ${waktu} · sidik main ${singkat(s.hashMain)} · sidik cadangan lengkap ${singkat(s.hashStateLengkap)} · ${jumlah}.`);
  }
  if (status === "gagal") return cek("backup", nama, "WARN", `Cadangan terakhir gagal${pesan ? `: ${pesan}` : " (alasan tidak tercatat di berkas status)"} — data di aplikasi tetap aman, hanya salinan cadangan di GitHub yang belum terbarui.`);
  if (status === "peringatan") return cek("backup", nama, "WARN", `Cadangan terakhir terkirim dengan peringatan${pesan ? `: ${pesan}` : ""}.`);
  return cek("backup", nama, "WARN", `Status cadangan belum dikenal (${status})${pesan ? `: ${pesan}` : ""} — keadaan cadangan belum bisa dipastikan.`);
}

// Menilai satu masukan lengkap dan mencap ranAt nyata saat penilaian.
// Dipakai action (sesudah pengumpulan) DAN bun test (tanpa runtime).
// Kelulusan berbasis FAIL (WARN bukan gagal) — tidak berubah di D191-G.
export function jalankanProbeDariMasukan(m: ProbeMasukan): LiveProbe {
  const checks = [nilaiCekDb(m.db), nilaiCekSnapshot(m.snapshot, m.db.meta, m.asOfTersimpan), nilaiCekLaporan(m.laporan), nilaiCekKontrak(m.kontrak), nilaiCekBackup(m.backup)];
  return { ranAt: new Date().toISOString(), checks, lulus: checks.every((c) => c.status !== "FAIL") };
}

async function bacaJsonPrivileged(ctx: Ctx, which: "snapshot" | "sharedContracts" | "backupStatus"): Promise<{ ok: boolean; isi: unknown; galat: string | null }> {
  try {
    const baca = await ctx.executePrivileged(privileged.readGarminFile, { which });
    if (!baca.ok || baca.content == null) return { ok: false, isi: null, galat: baca.error ?? "berkas tidak terbaca" };
    try {
      return { ok: true, isi: JSON.parse(baca.content) as unknown, galat: null };
    } catch {
      return { ok: false, isi: null, galat: "berkas bukan JSON yang sah" };
    }
  } catch (e) {
    return { ok: false, isi: null, galat: e instanceof Error ? e.message : String(e) };
  }
}

async function kumpulkanMasukanProbe(ctx: Ctx): Promise<ProbeMasukan> {
  const db = ctx.db<typeof schema>();
  let dbMasukan: MasukanDb;
  try {
    const [metaRows, hariRows, layerRows, insightRows, diagRows] = await Promise.all([
      db.select().from(schema.snapshotMeta).limit(1),
      db.select({ tanggal: schema.dailyHealth.date }).from(schema.dailyHealth).orderBy(asc(schema.dailyHealth.date)),
      db.select().from(schema.layers).limit(1),
      db.select().from(schema.insights).limit(1),
      db.select().from(schema.diagnostics).limit(1),
    ]);
    const meta = metaRows[0] ?? null;
    dbMasukan = {
      galat: null,
      jumlahBarisHarian: hariRows.length,
      tanggalPertama: hariRows[0]?.tanggal ?? null,
      tanggalTerakhir: hariRows[hariRows.length - 1]?.tanggal ?? null,
      meta: meta ? { schemaVersion: meta.schemaVersion, rangeStart: meta.rangeStart, rangeEnd: meta.rangeEnd, ownerFullName: meta.ownerFullName } : null,
      adaBarisDiagnostik: diagRows.length > 0,
      adaLayers: layerRows.length > 0,
      adaInsights: insightRows.length > 0,
    };
  } catch (e) {
    dbMasukan = { galat: e instanceof Error ? e.message : String(e), jumlahBarisHarian: 0, tanggalPertama: null, tanggalTerakhir: null, meta: null, adaBarisDiagnostik: false, adaLayers: false, adaInsights: false };
  }
  const bacaSnapshot = await bacaJsonPrivileged(ctx, "snapshot");
  const bacaKontrak = await bacaJsonPrivileged(ctx, "sharedContracts");
  const bacaBackup = await bacaJsonPrivileged(ctx, "backupStatus");
  const snapshot: MasukanSnapshot = bacaSnapshot.isi != null && typeof bacaSnapshot.isi === "object" && !Array.isArray(bacaSnapshot.isi)
    ? { ok: bacaSnapshot.ok, isi: bacaSnapshot.isi as Record<string, unknown>, galat: bacaSnapshot.galat }
    : { ok: false, isi: null, galat: bacaSnapshot.galat ?? "snapshot.json bukan objek JSON" };
  const laporan = {} as MasukanLaporan;
  for (const f of FORMAT_LAPORAN) {
    try {
      const b = await ctx.executePrivileged(privileged.readReportPdf, { format: f });
      laporan[f] = { ok: b.ok, base64: b.base64, bytes: b.bytes, sha256: b.sha256, berkas: b.berkas, data_sampai: b.data_sampai, sync_id: b.sync_id, error: b.error };
    } catch (e) {
      laporan[f] = { ok: false, base64: null, bytes: 0, sha256: null, berkas: null, data_sampai: null, sync_id: null, error: e instanceof Error ? e.message : String(e) };
    }
  }
  let asOfTersimpan: string | null = null;
  try {
    asOfTersimpan = (await readDiagnostics(ctx)).snapshotAsOf;
  } catch {
    asOfTersimpan = null;
  }
  return { db: dbMasukan, snapshot, laporan, kontrak: bacaKontrak, backup: bacaBackup, asOfTersimpan };
}

// Titik masuk action runLiveRuntimeProbe: kumpulkan keadaan hidup dari
// konteks runtime Space, nilai, dan kembalikan hasil bercap waktu nyata.
export async function jalankanProbeHidup(ctx: Ctx): Promise<LiveProbe> {
  return jalankanProbeDariMasukan(await kumpulkanMasukanProbe(ctx));
}
