// Tes DOM happy-dom (WP-5, D174-G): render React nyata, klik tombol,
// banner/blok perhatian muncul, dan tidak ada rahasia bocor ke DOM.
// Tanpa server HTTP lokal — DOM disediakan happy-dom di proses tes.
import { beforeAll, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";

beforeAll(() => {
  const win = new Window({ url: "http://localhost/" });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "CustomEvent", "Event", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "XMLSerializer"]) {
    if ((win as unknown as Record<string, unknown>)[key] !== undefined) g[key] = (win as unknown as Record<string, unknown>)[key];
  }
  g["IS_REACT_ACT_ENVIRONMENT"] = true;
});

describe("DOM happy-dom — komponen WP-5", () => {
  test("Kotak Sinyal Aktif merender banner perhatian; klik laci membuka kartu tenang; DOM bersih dari pola rahasia", async () => {
    const React = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { KotakSinyalAktif, LaciKartuTenang } = await import("../client/src/components/libC17");

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const sinyal = React.createElement("div", { key: "s" }, "Kartu sinyal uji");
    const tenang = React.createElement("div", { key: "t" }, "Kartu tenang uji");
    root.render(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(KotakSinyalAktif, { items: [sinyal] }),
        React.createElement(LaciKartuTenang, { items: [tenang], label: "Kartu tenang" }),
      ),
    );
    await new Promise((r) => setTimeout(r, 50));

    // Banner sinyal aktif tampil.
    expect(container.textContent).toContain("Sinyal Aktif — perlu perhatianmu");
    expect(container.textContent).toContain("Kartu sinyal uji");
    // Kartu tenang masih terlipat sebelum diklik.
    expect(container.textContent).not.toContain("Kartu tenang uji");

    // Klik tombol laci → kartu tenang muncul.
    const tombol = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("Kartu tenang"));
    expect(tombol).toBeTruthy();
    tombol!.dispatchEvent(new (window as never as { MouseEvent: typeof MouseEvent }).MouseEvent("click", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    expect(container.textContent).toContain("Kartu tenang uji");

    // Tidak ada pola rahasia (kunci API/token) bocor ke DOM.
    const html = container.innerHTML;
    expect(html).not.toMatch(/AIza[0-9A-Za-z_-]{10,}/);
    expect(html).not.toMatch(/Bearer\s+[0-9A-Za-z._-]{10,}/);
    expect(html).not.toMatch(/api[_-]?key/i);
    root.unmount();
  });

  test("chip ketuk-cepat memakai tinggi minimum 44px (utang UX 390px)", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const app = readFileSync(join(import.meta.dir, "../client/src/tabs/libC25.tsx"), "utf8");
    expect(app).not.toContain("min-h-[36px]");
  });
});
