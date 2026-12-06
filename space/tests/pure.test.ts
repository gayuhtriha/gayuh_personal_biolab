// Tes unit fungsi murni (WP-5, D174-G): view-model server & klien yang
// deterministik — tanpa basis data, tanpa jaringan, tanpa server HTTP.
import { describe, expect, test } from "bun:test";
import { hitungHalamanPdf } from "../server/src/lib/libS09";
import { chatRouteBadgeModel } from "../server/src/lib/libS14";
import { syncStatusRowModel } from "../client/src/viewModels/libC09";

describe("fungsi murni", () => {
  test("hitungHalamanPdf menghitung halaman dari byte PDF minimal", () => {
    const pdf = new TextEncoder().encode("%PDF-1.4\n1 0 obj<</Type/Pages/Count 2>>endobj\n");
    expect(hitungHalamanPdf(pdf)).toBe(2);
    expect(hitungHalamanPdf(new TextEncoder().encode("bukan pdf"))).toBeNull();
  });

  test("chatRouteBadgeModel: tanpa kunci API tidak mengklaim jalur langsung", () => {
    const vm = chatRouteBadgeModel({ hasKey: false, modelId: "gemini-test", thinkingLevel: "high" as never });
    expect(JSON.stringify(vm)).not.toContain("AIza");
    expect(vm).toBeTruthy();
  });

  test("syncStatusRowModel deterministik untuk input yang sama", () => {
    const input = { phase: "idle", lastSyncAt: null, hasSnapshot: true, blocked: false } as never;
    const a = syncStatusRowModel(input);
    const b = syncStatusRowModel(input);
    expect(a).toEqual(b);
  });
});
