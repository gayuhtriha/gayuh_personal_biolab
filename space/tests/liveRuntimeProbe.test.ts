// Probe runtime hidup D186-G (penutup E-31): Cek Kesehatan Runtime
// Space (Hidup) — server/src/domains/liveRuntimeProbe.ts — dieksekusi
// segar di runtime Space lewat action runLiveRuntimeProbe (argumen {})
// dan disimpan ke Diagnostik (field liveProbe) dengan ranAt nyata.
// Tes ini menilai penilai MURNI probe (tanpa konteks runtime) atas
// masukan yang dirakit dari BERKAS HIDUP (snapshot.json, penunjuk
// laporan_terbaru.json + ketiga PDF nyata, shared_contracts.json —
// dinamis seperti AG68, tanpa konstanta beku set #82), ditambah satu
// tes ujung-ke-ujung atas handler privileged readReportPdf yang sama
// dengan yang dipakai probe di runtime.
// BATAS KEJUJURAN: masukan `db` dirakit dari snapshot.json (berkas yang
// sama yang dipersist saveSnapshotByRef ke daily_health/snapshot_meta —
// jumlah baris = days.length, rentang = rangeStart..rangeEnd) dan
// keberadaan baris Diagnostik dibuktikan simpanan spaceRun hidup
// (MSG-GBG-20261205-008); pembacaan app.db yang sebenarnya hanya
// terjadi saat action berjalan di Space terbit (langkah D186-G 3b).
// Tes ini menjaga logika penilai + kesegaran ranAt + penolakan mutasi,
// bukan isi app.db.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  jalankanProbeDariMasukan,
  nilaiCekBackup,
  nilaiCekKontrak,
  nilaiCekLaporan,
  nilaiCekSnapshot,
} from "../server/src/domains/liveRuntimeProbe";
import type { HasilBacaPdf, ProbeMasukan } from "../server/src/domains/liveRuntimeProbe";
import { privilegedHandlers } from "../server/src/privileged";

const RUMAH = join(homedir(), "workspace", "garmin_base_graph");
const DIR_LAPORAN = join(RUMAH, "docs", "laporan_contoh");
const PETA: Record<string, string> = { mingguan: "mingguan", bulanan: "bulanan", dokter: "klinis" };
const FORMAT = ["mingguan", "bulanan", "dokter"] as const;

const bacaJson = (p: string): Record<string, unknown> => JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;

// Handler privileged nyata (dipakai probe di runtime) — dipanggil
// langsung di sini untuk bukti ujung-ke-ujung jalur baca PDF.
type HandlerPriv = (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
function handlerPrivileged(nama: string): HandlerPriv {
  const entri = (privilegedHandlers as unknown as {
    entries: { contract: { name: string }; handler: HandlerPriv }[];
  }).entries.find((e) => e.contract.name === nama);
  if (!entri) throw new Error(`handler privileged ${nama} tidak ditemukan`);
  return entri.handler;
}

// D189-G Bagian 3b: snapshot TERBIT masih v9 (61 kunci) sampai sinkron
// resmi Bagian 4 menerbitkan v10 — jadi fikstur v10 DIBANGUN DI DALAM
// TES dari snapshot v9 hidup: schemaVersion dinaikkan ke 10 dan blok
// petaPanasDetakJam berbentuk sah ditambahkan (dua lensa matriks 7x24
// kosong + ambang resmi [40, 75, 110]; bentuknya meniru blok nyata modul
// peta_panas_detak.py yang divalidasi Computation pada snapshot uji v10,
// MSG-GBG-20261206-001). Sesudah sinkron Bagian 4, berkas hidup sudah
// v10 dan dipakai apa adanya — jalur bangun ini tidak lagi terpakai.
function snapshotUjiV10(): Record<string, unknown> {
  const snap = bacaJson(join(RUMAH, "snapshot.json"));
  if (snap.schemaVersion === 10) return snap;
  const lensa = () => ({
    medianBpm: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => null)),
    jumlahSampel: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0)),
    ringkasan: { totalTitik: 0, slotTenang: null, slotAktif: null },
  });
  return {
    ...snap,
    schemaVersion: 10,
    petaPanasDetakJam: {
      lensa30Hari: { jendelaDari: snap.rangeStart, jendelaSampai: snap.rangeEnd, ...lensa() },
      lensaSeluruhRiwayat: lensa(),
      ambangSkalaBpm: [40, 75, 110],
    },
  };
}

// Masukan sehat dirakit dari berkas hidup saat tes berjalan.
function masukanSehat(): ProbeMasukan {
  const snapshot = snapshotUjiV10();
  const days = snapshot.days as { date: string }[];
  const penunjuk = bacaJson(join(DIR_LAPORAN, "laporan_terbaru.json")) as Record<
    string,
    { berkas: string; byte: number; sha256: string; data_sampai: string; sync_id: number }
  >;
  const laporan = {} as Record<(typeof FORMAT)[number], HasilBacaPdf>;
  for (const f of FORMAT) {
    const entri = penunjuk[PETA[f]];
    const bytes = readFileSync(join(DIR_LAPORAN, entri.berkas));
    laporan[f] = {
      ok: true,
      base64: bytes.toString("base64"),
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      berkas: entri.berkas,
      data_sampai: entri.data_sampai,
      sync_id: entri.sync_id,
      error: null,
    };
  }
  return {
    db: {
      galat: null,
      jumlahBarisHarian: days.length,
      tanggalPertama: days[0]?.date ?? null,
      tanggalTerakhir: days[days.length - 1]?.date ?? null,
      meta: {
        schemaVersion: snapshot.schemaVersion as number | null,
        rangeStart: snapshot.rangeStart as string,
        rangeEnd: snapshot.rangeEnd as string,
        ownerFullName: snapshot.ownerFullName as string,
      },
      adaBarisDiagnostik: true,
      adaLayers: typeof snapshot.layers === "object" && snapshot.layers !== null,
      adaInsights: typeof snapshot.insights === "object" && snapshot.insights !== null,
    },
    snapshot: { ok: true, isi: snapshot, galat: null },
    laporan,
    kontrak: { ok: true, isi: bacaJson(join(RUMAH, "shared_contracts.json")), galat: null },
    // D191-G: fikstur cadangan SUKSES sintetis (berkas status hidup ronde
    // ini belum ada — keadaan nyatanya diuji terpisah di blok backup).
    backup: {
      ok: true,
      isi: {
        waktuPush: "2026-12-06T14:05:00+07:00",
        hashMain: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
        hashStateLengkap: "f0e1d2c3b4a5968778695a4b3c2d1e0f9a8b7c6d",
        jumlahBerkas: 193,
        lolosPindaiToken: true,
        status: "sukses",
        pesan: null,
      },
      galat: null,
    },
    asOfTersimpan: snapshot.asOf as string | null,
  };
}

describe("probe runtime hidup D186-G — ranAt segar + penolakan mutasi", () => {
  test("(a) ranAt segar: lebih baru dari awal tes, dan berbeda antar dua pemanggilan", async () => {
    const awal = new Date().toISOString();
    const r1 = jalankanProbeDariMasukan(masukanSehat());
    await Bun.sleep(15);
    const r2 = jalankanProbeDariMasukan(masukanSehat());
    expect(r1.ranAt >= awal).toBe(true);
    expect(r2.ranAt > r1.ranAt).toBe(true);
    // D191-G: daftar id kini LIMA — penambahan terbuka cek "backup".
    expect(r1.checks.map((c) => c.id)).toEqual(["db", "snapshot", "laporan", "kontrak", "backup"]);
  });

  test("masukan sehat dari berkas hidup: kelima cek PASS dan probe lulus", () => {
    const hasil = jalankanProbeDariMasukan(masukanSehat());
    expect(hasil.checks.map((c) => c.status)).toEqual(["PASS", "PASS", "PASS", "PASS", "PASS"]);
    expect(hasil.lulus).toBe(true);
    expect(hasil.checks.find((c) => c.id === "snapshot")?.detail).toContain("Snapshot v10 termuat");
    expect(hasil.checks.find((c) => c.id === "snapshot")?.detail).toContain("62 kunci");
    expect(hasil.checks.find((c) => c.id === "snapshot")?.detail).toContain("blok peta panas detak ada");
    expect(hasil.checks.find((c) => c.id === "laporan")?.detail).toContain("Ketiga PDF terbaca");
    expect(hasil.checks.find((c) => c.id === "backup")?.nama).toBe("Cadangan GitHub");
  });

  test("D188-G Bagian 3a: detail cek snapshot membedakan pindaian jam vs profil pengguna (terisi/kosong)", () => {
    const sehat = masukanSehat();
    const meta = sehat.db.meta;
    // Cabang TERISI — keadaan hidup #84: profil terisi dari data.
    const terisi = nilaiCekSnapshot(sehat.snapshot, meta, sehat.asOfTersimpan);
    expect(terisi.status).toBe("PASS");
    expect(terisi.detail).toContain("pindaian jam");
    expect(terisi.detail).toContain("profil pengguna: terisi");
    expect(terisi.detail).not.toContain("profil pengguna: kosong");
    // Cabang KOSONG — keadaan #83: kedua field profil null -> tetap PASS
    // (profil kosong bukan kegagalan, F-1), keterangan jujur "kosong".
    const profilKosong = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    (profilKosong.config as { profil_perangkat: unknown }).profil_perangkat = { nama_perangkat: null, versi_firmware: null };
    const kosong = nilaiCekSnapshot({ ok: true, isi: profilKosong, galat: null }, meta, sehat.asOfTersimpan);
    expect(kosong.status).toBe("PASS");
    expect(kosong.detail).toContain("profil pengguna: kosong");
    expect(kosong.detail).not.toContain("profil pengguna: terisi");
    // Mutasi negatif: blok profil_perangkat DIHAPUS dari snapshot ->
    // keterangan wajib "kosong", bukan "terisi".
    const profilHapus = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    delete (profilHapus.config as { profil_perangkat?: unknown }).profil_perangkat;
    const hapus = nilaiCekSnapshot({ ok: true, isi: profilHapus, galat: null }, meta, sehat.asOfTersimpan);
    expect(hapus.status).toBe("PASS");
    expect(hapus.detail).toContain("profil pengguna: kosong");
    expect(hapus.detail).not.toContain("profil pengguna: terisi");
    // Mutasi negatif: profil null seluruhnya -> "kosong", bukan "terisi".
    const profilNull = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    (profilNull.config as { profil_perangkat: unknown }).profil_perangkat = null;
    const nul = nilaiCekSnapshot({ ok: true, isi: profilNull, galat: null }, meta, sehat.asOfTersimpan);
    expect(nul.detail).toContain("profil pengguna: kosong");
    expect(nul.detail).not.toContain("profil pengguna: terisi");
    // Cabang WARN (rentang termuat berbeda) juga membawa keterangan.
    const metaBeda = { ...(meta as NonNullable<typeof meta>), rangeEnd: "2026-12-04" };
    const warn = nilaiCekSnapshot(sehat.snapshot, metaBeda, sehat.asOfTersimpan);
    expect(warn.status).toBe("WARN");
    expect(warn.detail).toContain("Pindaian jam:");
    expect(warn.detail).toContain("profil pengguna: terisi");
  });

  test("(b) mutasi negatif laporan: penunjuk yang dirusak DITOLAK (cek laporan FAIL, bukan PASS)", () => {
    const sehat = masukanSehat();
    // Penunjuk byte salah -> handler readReportPdf menolak (pesan persis
    // handler privileged.ts) — penilai wajib FAIL.
    const byteSalah: ProbeMasukan = structuredClone(sehat);
    byteSalah.laporan.mingguan = { ...sehat.laporan.mingguan, ok: false, error: "ukuran berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json" };
    const h1 = jalankanProbeDariMasukan(byteSalah);
    expect(h1.checks.find((c) => c.id === "laporan")?.status).toBe("FAIL");
    expect(h1.lulus).toBe(false);
    // Penunjuk SHA salah -> handler menolak.
    const shaSalah: ProbeMasukan = structuredClone(sehat);
    shaSalah.laporan.dokter = { ...sehat.laporan.dokter, ok: false, error: "sha256 berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json" };
    expect(nilaiCekLaporan(shaSalah.laporan).status).toBe("FAIL");
    // Berkas tak terbaca -> FAIL.
    const takTerbaca: ProbeMasukan = structuredClone(sehat);
    takTerbaca.laporan.bulanan = { ...sehat.laporan.bulanan, ok: false, bytes: 0, base64: null, sha256: null, error: "ENOENT: no such file" };
    expect(nilaiCekLaporan(takTerbaca.laporan).status).toBe("FAIL");
    // Pertahanan berlapis penilai sendiri: ok:true tetapi isi bukan PDF.
    const bukanPdf: ProbeMasukan = structuredClone(sehat);
    bukanPdf.laporan.mingguan = { ...sehat.laporan.mingguan, base64: Buffer.from("bukan pdf", "utf8").toString("base64") };
    expect(nilaiCekLaporan(bukanPdf.laporan).status).toBe("FAIL");
    // ok:true tetapi sidik SHA tidak berbentuk 64 hex.
    const shaRusak: ProbeMasukan = structuredClone(sehat);
    shaRusak.laporan.mingguan = { ...sehat.laporan.mingguan, sha256: "xyz" };
    expect(nilaiCekLaporan(shaRusak.laporan).status).toBe("FAIL");
  });

  test("(b) mutasi negatif snapshot: versi/kunci/perangkat yang dirusak DITOLAK", () => {
    const sehat = masukanSehat();
    const meta = sehat.db.meta;
    // D189-G: schemaVersion 9 (versi SEBELUM v10) kini wajib DITOLAK.
    const versiLama = { ...sehat.snapshot.isi, schemaVersion: 9 } as Record<string, unknown>;
    expect(nilaiCekSnapshot({ ok: true, isi: versiLama, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    const kunciKurang = { ...sehat.snapshot.isi } as Record<string, unknown>;
    delete kunciKurang.ambientStrain;
    expect(nilaiCekSnapshot({ ok: true, isi: kunciKurang, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    const tanpaPerangkat = { ...sehat.snapshot.isi } as Record<string, unknown>;
    delete tanpaPerangkat.perangkat;
    expect(nilaiCekSnapshot({ ok: true, isi: tanpaPerangkat, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    const idKosong = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    (idKosong.perangkat as { device_id: unknown }).device_id = null;
    expect(nilaiCekSnapshot({ ok: true, isi: idKosong, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    // D189-G: ID perangkat yang bukan ID jam tercatat wajib DITOLAK.
    const idSalah = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    (idSalah.perangkat as { device_id: unknown }).device_id = "1234567890";
    expect(nilaiCekSnapshot({ ok: true, isi: idSalah, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    // D189-G: blok petaPanasDetakJam dihapus (kunci 62 -> 61) wajib DITOLAK.
    const tanpaPeta = { ...sehat.snapshot.isi } as Record<string, unknown>;
    delete tanpaPeta.petaPanasDetakJam;
    expect(nilaiCekSnapshot({ ok: true, isi: tanpaPeta, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    // D189-G: ambang skala peta panas yang digeser wajib DITOLAK.
    const ambangGeser = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    (ambangGeser.petaPanasDetakJam as { ambangSkalaBpm: unknown }).ambangSkalaBpm = [40, 75, 111];
    expect(nilaiCekSnapshot({ ok: true, isi: ambangGeser, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    // D189-G: salah satu lensa peta panas hilang wajib DITOLAK.
    const lensaHilang = structuredClone(sehat.snapshot.isi) as Record<string, unknown>;
    delete (lensaHilang.petaPanasDetakJam as { lensaSeluruhRiwayat?: unknown }).lensaSeluruhRiwayat;
    expect(nilaiCekSnapshot({ ok: true, isi: lensaHilang, galat: null }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
    // Snapshot tak terbaca -> FAIL.
    expect(nilaiCekSnapshot({ ok: false, isi: null, galat: "berkas tidak terbaca" }, meta, sehat.asOfTersimpan).status).toBe("FAIL");
  });

  test("(b) mutasi negatif kontrak: versi kontrak yang dirusak DITOLAK", () => {
    expect(nilaiCekKontrak({ ok: true, isi: { versiKontrak: 99 }, galat: null }).status).toBe("FAIL");
    expect(nilaiCekKontrak({ ok: true, isi: { tanpaVersi: true }, galat: null }).status).toBe("FAIL");
    expect(nilaiCekKontrak({ ok: false, isi: null, galat: "berkas tidak terbaca" }).status).toBe("FAIL");
  });

  test("D191-G cek backup: tanpa berkas status -> WARN jujur dan probe TETAP lulus", () => {
    const sehat = masukanSehat();
    // Keadaan nyata ronde ini: berkas status_backup_github.json belum ada.
    const tanpaBerkas: ProbeMasukan = { ...sehat, backup: { ok: false, isi: null, galat: "ENOENT: no such file or directory" } };
    const hasil = jalankanProbeDariMasukan(tanpaBerkas);
    const backup = hasil.checks.find((c) => c.id === "backup");
    expect(backup?.nama).toBe("Cadangan GitHub");
    expect(backup?.status).toBe("WARN");
    expect(backup?.detail).toContain("belum terkonfigurasi");
    expect(backup?.detail).toContain("menunggu token");
    // KRITIS D191-G: WARN backup TIDAK menggagalkan kelulusan keseluruhan.
    expect(hasil.lulus).toBe(true);
    expect(hasil.checks.filter((c) => c.id !== "backup").map((c) => c.status)).toEqual(["PASS", "PASS", "PASS", "PASS"]);
    // Status eksplisit "belum-terkonfigurasi" di berkas -> WARN yang sama.
    const belumKonfig = nilaiCekBackup({ ok: true, isi: { waktuPush: null, hashMain: null, hashStateLengkap: null, jumlahBerkas: null, lolosPindaiToken: null, status: "belum-terkonfigurasi", pesan: null }, galat: null });
    expect(belumKonfig.status).toBe("WARN");
    expect(belumKonfig.detail).toContain("belum terkonfigurasi");
    expect(belumKonfig.detail).toContain("menunggu token");
    // Isi rusak/bukan objek -> tetap WARN jujur, bukan FAIL, bukan lemparan.
    expect(nilaiCekBackup({ ok: true, isi: "bukan objek", galat: null }).status).toBe("WARN");
    expect(nilaiCekBackup({ ok: true, isi: { status: "aneh", pesan: "status uji" }, galat: null }).status).toBe("WARN");
  });

  test("D191-G cek backup: status sukses -> PASS memuat waktu push, sidik singkat, jumlah berkas", () => {
    const sehat = masukanSehat();
    const backup = nilaiCekBackup(sehat.backup);
    expect(backup.status).toBe("PASS");
    expect(backup.detail).toContain("2026-12-06T14:05:00+07:00");
    expect(backup.detail).toContain("a1b2c3d");
    expect(backup.detail).toContain("f0e1d2c");
    expect(backup.detail).not.toContain("a1b2c3d4e5f6");
    expect(backup.detail).toContain("193 berkas");
    const hasil = jalankanProbeDariMasukan(sehat);
    expect(hasil.checks.find((c) => c.id === "backup")?.status).toBe("PASS");
    expect(hasil.lulus).toBe(true);
  });

  test("D191-G cek backup: status gagal/peringatan -> WARN informatif memuat pesan, probe tetap lulus", () => {
    const sehat = masukanSehat();
    const gagal: ProbeMasukan = structuredClone(sehat);
    gagal.backup = { ok: true, isi: { waktuPush: null, hashMain: null, hashStateLengkap: null, jumlahBerkas: null, lolosPindaiToken: null, status: "gagal", pesan: "jaringan ke GitHub terputus" }, galat: null };
    const hasilGagal = jalankanProbeDariMasukan(gagal);
    const cekGagal = hasilGagal.checks.find((c) => c.id === "backup");
    expect(cekGagal?.status).toBe("WARN");
    expect(cekGagal?.detail).toContain("jaringan ke GitHub terputus");
    expect(hasilGagal.lulus).toBe(true);
    const peringatan = nilaiCekBackup({ ok: true, isi: { waktuPush: "2026-12-06T14:05:00+07:00", hashMain: "a1b2c3d4", hashStateLengkap: "f0e1d2c3", jumlahBerkas: 193, lolosPindaiToken: true, status: "peringatan", pesan: "token belum dimasukkan" }, galat: null });
    expect(peringatan.status).toBe("WARN");
    expect(peringatan.detail).toContain("token belum dimasukkan");
  });

  test("ujung-ke-ujung: handler privileged readReportPdf membaca ketiga PDF hidup dan cocok dengan penunjuk", async () => {
    const baca = handlerPrivileged("readReportPdf");
    const penunjuk = bacaJson(join(DIR_LAPORAN, "laporan_terbaru.json")) as Record<
      string,
      { berkas: string; byte: number; sha256: string; data_sampai: string; sync_id: number }
    >;
    for (const f of FORMAT) {
      const r = await baca({ format: f });
      expect(r.ok).toBe(true);
      expect(r.bytes as number).toBeGreaterThan(0);
      expect(r.bytes).toBe(penunjuk[PETA[f]].byte);
      expect(r.sha256).toBe(penunjuk[PETA[f]].sha256);
      expect(String(r.sha256)).toMatch(/^[0-9a-f]{64}$/);
      expect(String(r.base64)).toMatch(/^JVBERi0/);
      expect(r.berkas).toBe(penunjuk[PETA[f]].berkas);
      expect(r.data_sampai).toBe(penunjuk[PETA[f]].data_sampai);
      expect(r.sync_id).toBe(penunjuk[PETA[f]].sync_id);
    }
  });

  test("penjaga kejujuran E-31: runSpaceTests tidak mengarang run kosong; probe terdaftar; batas baris terjaga", () => {
    const ROOT = join(import.meta.dir, "..");
    const diag = readFileSync(join(ROOT, "server/src/domains/diagnostics.ts"), "utf8");
    // Pola palsu WP-5 (run kosong bercap waktu baru) SUDAH HILANG —
    // yang dicek adalah ungkapan karangannya persis, bukan sekadar
    // katanya (kata itu kini hanya ada di komentar larangan).
    expect(diag).not.toContain("{ ranAt: new Date().toISOString(), durationMs: 0, results: [] }");
    expect(diag).toContain("const run = diag.spaceRun ?? null;");
    expect(diag).toContain("runLiveRuntimeProbe");
    expect(diag).toContain("liveProbe: diag.liveProbe");
    // Perbandingan byte/SHA-vs-penunjuk di handler privileged terkunci.
    const priv = readFileSync(join(ROOT, "server/src/privileged.ts"), "utf8");
    expect(priv).toContain("ukuran berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json");
    expect(priv).toContain("sha256 berkas laporan tidak cocok dengan penunjuk laporan_terbaru.json");
    // Batas baris D186-G: modul probe <= 250, domain diagnostik < 600.
    const baris = (p: string) => readFileSync(p, "utf8").split("\n").length;
    expect(baris(join(ROOT, "server/src/domains/liveRuntimeProbe.ts"))).toBeLessThanOrEqual(250);
    // D188-G Bagian 3a: keterangan profil tidak mengarang nama/firmware —
    // modul probe tidak boleh memuat nilai profil itu sebagai teks.
    const probe = readFileSync(join(ROOT, "server/src/domains/liveRuntimeProbe.ts"), "utf8");
    expect(probe).not.toContain("Garmin Forerunner 965");
    expect(probe).not.toContain("29.52");
    expect(baris(join(ROOT, "server/src/domains/diagnostics.ts"))).toBeLessThan(600);
    expect(baris(join(ROOT, "server/src/lib/libS19.ts"))).toBeLessThan(600);
    expect(baris(join(ROOT, "server/src/lib/libS20.ts"))).toBeLessThan(600);
    expect(baris(join(ROOT, "server/src/lib/libS21.ts"))).toBeLessThan(600);
  });

  test("D191-G penjaga: jalur baca status cadangan = daftar putih privileged yang sama; Diagnostik merender generik", () => {
    const ROOT = join(import.meta.dir, "..");
    const priv = readFileSync(join(ROOT, "server/src/privileged.ts"), "utf8");
    // Berkas status hanya terbaca lewat daftar putih readGarminFile —
    // tanpa jalur baca baru, tanpa URL berkredensial di kode sumber.
    expect(priv).toContain('backupStatus: join(HOME, "workspace", "garmin_base_graph", "status_backup_github.json")');
    expect(priv).toContain('"backupStatus"');
    expect(priv).not.toContain("github.com/gayuhtriha");
    expect(priv).not.toContain("github_pat_");
    const probe = readFileSync(join(ROOT, "server/src/domains/liveRuntimeProbe.ts"), "utf8");
    expect(probe).toContain('bacaJsonPrivileged(ctx, "backupStatus")');
    expect(probe).toContain('"Cadangan GitHub"');
    const s19 = readFileSync(join(ROOT, "server/src/lib/libS19.ts"), "utf8");
    expect(s19).toContain('"backup"');
    // Tab Diagnostik merender daftar cek secara GENERIK dari hasil probe
    // (map atas checks) — cek backup ikut tampil tanpa kode khusus per id.
    const tab = readFileSync(join(ROOT, "client/src/tabs/libC29.tsx"), "utf8");
    expect(tab).toContain("liveProbe.checks.map((c)");
    expect(tab).toContain("status cadangan GitHub");
    expect(tab).not.toContain('c.id === "backup"');
    expect(tab).not.toContain('c.id !== "backup"');
    const baris = (p: string) => readFileSync(p, "utf8").split("\n").length;
    expect(baris(join(ROOT, "server/src/privileged.ts"))).toBeLessThanOrEqual(600);
    expect(baris(join(ROOT, "client/src/tabs/libC29.tsx"))).toBeLessThanOrEqual(500);
  });
});
