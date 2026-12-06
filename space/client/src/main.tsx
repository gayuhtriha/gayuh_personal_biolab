import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
// WP-1 font lokal (D170-G): @fontsource dimuat lewat impor JS/TS — cara
// pakai resmi @fontsource — supaya bundler menguraikan url(./files/*.woff2)
// di dalam CSS paket relatif terhadap direktori paket, bukan terhadap
// client/src/theme.css (penyebab gagal build artifact 2x: bun-plugin-tailwind
// meng-inline @import CSS lalu gagal resolusi ./files/*). Jangan pindahkan
// kembali ke @import di theme.css.
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./theme.css";
// Before rendering: stamps the device target on <html> (see spaceTarget.ts).
import { spaceView } from "./spaceTarget";
import { Widget } from "./Widget";

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

// If you edit this file: keep `<QueryClientProvider client={spaceQueryClient}>`
// wrapping the app (every space shares the SDK's QueryClient), and keep
// BOTH the `hatch-space-root` class AND the `data-hatch-space-root`
// attribute on the outer div. The SDK styles select on
// `.hatch-space-root[data-hatch-space-root]` to apply mobile safe-area
// insets (notches, gesture bars, etc.), correct viewport sizing, and the
// hosting header/chrome offsets — dropping either breaks layout silently.
//
// The host opens the widget with `#hatch_view=widget`; it renders in the same
// frame as the app, in place of it.
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        {spaceView === "widget" ? <Widget /> : <App />}
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
