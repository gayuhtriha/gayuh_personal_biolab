import { QueryClient } from "@tanstack/react-query";
import React from "react";
import type { z } from "zod";
import type { ActionDef } from "./index";

const TOKEN_STORAGE_KEY = "gayuh_biolab_access_token";
const authListeners = new Set<() => void>();

function captureUrlTokenOnce() {
  if (typeof window === "undefined") return;
  const hash = window.location.hash || "";
  const m = /(?:^|[#&])token=([a-fA-F0-9_-]{16,128})/.exec(hash);
  if (m && m[1]) {
    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, m[1]);
    } catch {}
    const cleaned = hash
      .replace(/token=[a-fA-F0-9_-]{16,128}&?/g, "")
      .replace(/[&#]$/, "");
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search + (cleaned && cleaned !== "#" ? cleaned : ""),
    );
  }
}

captureUrlTokenOnce();

export function getBiolabToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.localStorage.getItem(TOKEN_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function setBiolabToken(token: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  } catch {}
  authListeners.forEach((fn) => fn());
}

export function clearBiolabToken() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
  authListeners.forEach((fn) => fn());
}

export function subscribeBiolabAuth(listener: () => void): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export const spaceQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

export function SafeAreaTopScrim() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top,0px)] bg-black/80"
    />
  );
}

type InferInput<T> = T extends ActionDef<infer I, any>
  ? I
  : T extends { request: z.ZodType<infer I> }
    ? I
    : unknown;

type InferOutput<T> = T extends ActionDef<any, infer O>
  ? O
  : T extends { response: z.ZodType<infer O> }
    ? O
    : unknown;

export type ActionClient<TActions> = {
  [K in keyof TActions]: {} extends InferInput<TActions[K]>
    ? (args?: InferInput<TActions[K]>) => Promise<InferOutput<TActions[K]>>
    : (args: InferInput<TActions[K]>) => Promise<InferOutput<TActions[K]>>;
};

export type ApiRequest<TClient, K extends keyof TClient> = TClient[K] extends (
  args: infer A,
) => any
  ? A
  : never;

export type ApiResponse<TClient, K extends keyof TClient> = TClient[K] extends (
  ...args: any[]
) => Promise<infer R>
  ? R
  : never;

export function createActionClient<TActions extends Record<string, any>>(): ActionClient<TActions> {
  return new Proxy({} as ActionClient<TActions>, {
    get(_target, prop) {
      if (typeof prop !== "string" || prop === "then") return undefined;
      return async (args?: unknown) => {
        const token = getBiolabToken();
        const res = await fetch("/actions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "X-Biolab-Token": token } : {}),
          },
          body: JSON.stringify({ action: prop, args: args ?? {} }),
        });
        if (res.status === 401) {
          clearBiolabToken();
          throw new Error("Sesi BioLab terkunci (401). Silakan masukkan Access Token Anda.");
        }
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          const msg =
            (payload && typeof payload === "object" && "error" in payload && String((payload as any).error)) ||
            `HTTP ${res.status} pada action ${prop}`;
          throw new Error(msg);
        }
        return payload;
      };
    },
  });
}
