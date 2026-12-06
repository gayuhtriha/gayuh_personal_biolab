// Registri tes AG (WP-5, D174-G): seluruh badan tes AG hidup di tests/,
// berkas produksi bersih dari badan tes, dan pemisahan R-DEV-08 berlaku.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const suite = readFileSync(join(ROOT, "tests/spaceSuite.ts"), "utf8");

function* walk(dir: string): Generator<string> {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.tsx?$/.test(e)) yield p;
  }
}

describe("registri AG terekstraksi", () => {
  test("minimal 87 ID AG unik (AG01–AG92) ada di tests/spaceSuite.ts", () => {
    const ids = new Set([...suite.matchAll(/buildTestResult\("(AG\d+)"/g)].map((m) => m[1]));
    expect(ids.size).toBeGreaterThanOrEqual(87);
  });

  test("AG68 di suite memakai pembacaan dinamis penunjuk, bukan konstanta beku", () => {
    const seg = suite.slice(suite.indexOf('id: "AG68"'), suite.indexOf('id: "AG69"'));
    expect(seg).toContain("laporan_terbaru.json");
    expect(seg).not.toContain("13796");
    expect(seg).not.toContain("22968");
  });

  test("berkas produksi server/src & client/src tidak memuat badan tes AG", () => {
    for (const dir of ["server/src", "client/src"]) {
      for (const f of walk(join(ROOT, dir))) {
        const t = readFileSync(f, "utf8");
        expect(t.includes('buildTestResult("AG')).toBe(false);
      }
    }
  });

  test("R-DEV-08: getDashboard murni baca; sweepSyncState aksi tersendiri", () => {
    const dash = readFileSync(join(ROOT, "server/src/domains/dashboard.ts"), "utf8");
    expect(dash).not.toContain("applySweep(");
    const gate = readFileSync(join(ROOT, "server/src/domains/syncGate.ts"), "utf8");
    expect(gate).toContain("sweepSyncState");
    expect(gate).toContain("applySweep(ctx)");
  });

  test("actions.ts barrel tipis & semua domain di bawah 600 baris", () => {
    const baris = (p: string) => readFileSync(p, "utf8").split("\n").length;
    expect(baris(join(ROOT, "server/src/actions.ts"))).toBeLessThan(200);
    for (const f of readdirSync(join(ROOT, "server/src/domains"))) {
      expect(baris(join(ROOT, "server/src/domains", f))).toBeLessThan(600);
    }
  });
});
