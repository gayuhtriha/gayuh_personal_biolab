import {
  clearBiolabToken,
  getBiolabToken,
  setBiolabToken,
  spaceQueryClient,
  subscribeBiolabAuth,
} from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import React, { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../../space/client/src/App";
import { spaceView } from "../../space/client/src/spaceTarget";
import { Widget } from "../../space/client/src/Widget";

import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";

function SovereignGate({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string>(() => getBiolabToken());
  const [draft, setDraft] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    return subscribeBiolabAuth(() => {
      setTokenState(getBiolabToken());
    });
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    setVerifying(true);
    setErrMsg(null);
    try {
      const res = await fetch("/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Biolab-Token": cleaned,
        },
        body: JSON.stringify({ action: "getSyncStatus", args: {} }),
      });
      if (res.status === 401) {
        setErrMsg("Token ditolak (401). Pastikan Anda memasukkan BIOLAB_SYNC_TOKEN yang sah.");
        return;
      }
      if (!res.ok) {
        setErrMsg(`Gagal memverifikasi sesi (HTTP ${res.status}).`);
        return;
      }
      spaceQueryClient.clear();
      setBiolabToken(cleaned);
      setDraft("");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menghubungi server BioLab.");
    } finally {
      setVerifying(false);
    }
  }

  if (!token) {
    return (
      <div className="latar-glow flex min-h-dvh items-center justify-center bg-black px-4 py-10 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-white/20 bg-slate-900/75 p-6 shadow-2xl backdrop-blur-xl">
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-widest text-emerald-400 uppercase">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Sovereign Exocortex · Vault R2
          </div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-white">
            GAYUH BIOLAB GRAPH
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Dasbor analitik biometrik penuh (Snapshot v10, Kurva ATL/CTL/TSB, Peta Panas Detak, Jurnal &amp; Laporan PDF). Masukkan{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-emerald-300">BIOLAB_SYNC_TOKEN</code>{" "}
            untuk membuka sesi terenkripsi di perangkat ini.
          </p>
          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <div>
              <label htmlFor="biolab-token-input" className="mb-1 block text-xs font-medium text-slate-300">
                Access Token BioLab
              </label>
              <input
                id="biolab-token-input"
                type="password"
                autoComplete="off"
                placeholder="Tempel BIOLAB_SYNC_TOKEN..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full rounded-xl border border-white/25 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            {errMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {errMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={verifying || !draft.trim()}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {verifying ? "Memverifikasi Kunci Vault..." : "Buka Gayuh BioLab"}
            </button>
          </form>
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
            <span>100% Python Single-Truth · Cloudflare R2</span>
            <a
              href="https://tricore-nexus.pages.dev"
              className="font-medium text-sky-400 hover:text-sky-300"
            >
              Ke Konsol Tri-Core Nexus →
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-50 flex items-center justify-between border-b border-white/10 bg-black/85 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="font-semibold text-white">Gayuh BioLab Sovereign</span>
          <span className="hidden text-slate-400 sm:inline">· Cloudflare R2 + GitHub Actions (07:45 &amp; 12:30 WIB)</span>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="https://tricore-nexus.pages.dev"
            className="font-medium text-sky-400 hover:text-sky-300"
          >
            Tri-Core Nexus ↗
          </a>
          <button
            type="button"
            onClick={() => {
              spaceQueryClient.clear();
              clearBiolabToken();
            }}
            className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-slate-300 hover:bg-white/10"
          >
            Kunci
          </button>
        </div>
      </div>
      {children}
    </>
  );
}

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        <SovereignGate>{spaceView === "widget" ? <Widget /> : <App />}</SovereignGate>
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
