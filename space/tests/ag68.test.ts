// AG68 dinamis (WP-5, D174-G menyerap sisa WP-1 di bawah D170-G;
// diperluas D183-G Bagian 1d): info laporan PDF dicocokkan ke berkas
// penunjuk laporan_terbaru.json + berkas PDF NYATA yang ditunjuk saat
// tes berjalan — BUKAN konstanta beku set 2026-12-03. Maksud tes
// dipertahankan: info PDF cocok berkas asli, dan (1d) label/nama yang
// disajikan jalur unduh DITURUNKAN dari penunjuk yang sama.
// D189-G (penutup, preseden D185-G/T148/D145-G/D182-G/D184-G): pin beku
// contoh kesegaran + komentar penunjuk diperbarui 82 -> 87 karena
// sinkron #87 mengganti set contoh (lama 61.091/69.227/52.002 byte, 5/6/3
// halaman, sync 82, data s/d 2026-12-04; baru 61.479/69.320/52.054 byte,
// 5/6/3 halaman — dihitung ulang dari PDF nyata, sync 87,
// data s/d 2026-12-05). Cek byte/halaman di tes ini tetap DINAMIS
// (dibaca dari penunjuk + PDF nyata), bukan konstanta beku baru.
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { LAPORAN_PDF_INFO, hitungHalamanPdf, periodeLaporanTeks, tanggalTerbitTeks } from "../server/src/lib/libS09";
import { uraiHasilKesegaran } from "../server/src/lib/libS28";

const DIR = join(homedir(), "workspace/garmin_base_graph/docs/laporan_contoh");
const penunjuk = JSON.parse(readFileSync(join(DIR, "laporan_terbaru.json"), "utf8")) as Record<
  string,
  { berkas: string; byte: number; sha256: string; data_sampai: string; sync_id: number }
>;
const PETA: Record<string, string> = { mingguan: "mingguan", bulanan: "bulanan", dokter: "klinis" };
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const fmtId = (iso: string) => `${Number(iso.slice(8, 10))} ${BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

describe("AG68 dinamis — info PDF cocok dengan berkas asli (penunjuk WP-1)", () => {
  test("struktur info: 3 format persis sebutan user, tanpa field beku ukuran/halaman/nama/periode/tanggal", () => {
    expect(LAPORAN_PDF_INFO.berkas.map((b) => b.id)).toEqual(["mingguan", "bulanan", "dokter"]);
    expect(LAPORAN_PDF_INFO.berkas.map((b) => b.label)).toEqual(["Laporan 7 Hari", "Laporan Sebulan", "Ringkasan Dokter"]);
    expect(LAPORAN_PDF_INFO as Record<string, unknown>).not.toHaveProperty("contohTanggalTeks");
    for (const b of LAPORAN_PDF_INFO.berkas) {
      expect(b as Record<string, unknown>).not.toHaveProperty("ukuranBytes");
      expect(b as Record<string, unknown>).not.toHaveProperty("halaman");
      expect(b as Record<string, unknown>).not.toHaveProperty("namaBerkas");
      expect(b as Record<string, unknown>).not.toHaveProperty("periodeTeks");
    }
  });

  for (const b of LAPORAN_PDF_INFO.berkas) {
    test(`berkas ${b.id}: byte & halaman cocok dengan PDF nyata dari penunjuk`, () => {
      const entri = penunjuk[PETA[b.id]];
      expect(entri).toBeTruthy();
      // Berkas yang dilayani jalur unduh adalah berkas yang DITUNJUK
      // penunjuk saat ini — bukan nama bertanggal beku di konstanta info.
      const bytes = readFileSync(join(DIR, entri.berkas));
      expect(bytes.length).toBe(entri.byte);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(entri.sha256);
      expect(bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      const halaman = hitungHalamanPdf(bytes);
      expect(halaman).not.toBeNull();
      expect(halaman!).toBeGreaterThan(0);
    });

    test(`turunan 1(d) ${b.id}: periode & tanggal terbit dihitung dari penunjuk (data_sampai ${penunjuk[PETA[b.id]]?.data_sampai})`, () => {
      const entri = penunjuk[PETA[b.id]];
      const periode = periodeLaporanTeks(b.id, entri.data_sampai);
      expect(periode).not.toBeNull();
      // Ujung periode WAJIB tanggal data penunjuk dalam format Indonesia.
      expect(periode!).toContain(fmtId(entri.data_sampai));
      // Tanggal terbit WAJIB tanggal pada nama berkas penunjuk.
      const tglBerkas = /_(\d{4}-\d{2}-\d{2})\.pdf$/.exec(entri.berkas)?.[1];
      expect(tglBerkas).toBeTruthy();
      expect(tanggalTerbitTeks(entri.berkas)).toBe(fmtId(tglBerkas!));
      // Penunjuk saat ini (D189-G): ketiga format sinkron 87, data s/d 2026-12-05.
      // Set baru (sinkron #87): mingguan 61.479 byte/5 halaman,
      // bulanan 69.320 byte/6 halaman, dokter 52.054 byte/3 halaman —
      // mengganti set D185-G (61.091/69.227/52.002 byte, 5/6/3 halaman, sinkron 82).
      expect(entri.sync_id).toBeGreaterThan(0);
    });
  }

  test("turunan murni: jendela 7/30 hari + dokter dari data_sampai contoh tetap", () => {
    expect(periodeLaporanTeks("mingguan", "2026-12-05")).toBe("Pekan 29 Nov – 5 Des 2026");
    expect(periodeLaporanTeks("bulanan", "2026-12-05")).toBe("Periode 30 hari · 6 Nov – 5 Des 2026");
    expect(periodeLaporanTeks("dokter", "2026-12-05")).toBe("1 Okt – 5 Des 2026 · 66 hari tercatat");
    expect(periodeLaporanTeks("mingguan", null)).toBeNull();
    expect(tanggalTerbitTeks("Laporan_Mingguan_2026-12-05.pdf")).toBe("5 Des 2026");
    expect(tanggalTerbitTeks("berkas-tanpa-tanggal.pdf")).toBeNull();
  });

  test("uraiHasilKesegaran: satu baris JSON kontrak laporan_kesegaran.py + penolakan keluaran rusak", () => {
    // Contoh kontrak memakai set terbit saat ini (D189-G: sinkron 87,
    // data s/d 2026-12-05) — sebelumnya sinkron 82 (set D185-G).
    expect(uraiHasilKesegaran('{"ok": true, "diperbarui": false, "sync_id": 87, "data_sampai": "2026-12-05", "alasan": null}\n'))
      .toEqual({ ok: true, diperbarui: false, sync_id: 87, data_sampai: "2026-12-05", alasan: null });
    expect(uraiHasilKesegaran("bukan json")).toBeNull();
    expect(uraiHasilKesegaran("")).toBeNull();
    expect(uraiHasilKesegaran('{"ok": "ya"}')).toBeNull();
  });
});
