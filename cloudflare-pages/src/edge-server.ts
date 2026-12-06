import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs from "sql.js";
import { Actions } from "../../space/server/src/actions";
import * as schema from "../../space/server/src/schema";
import type { Ctx } from "../sdk-shim/index";
import { createEdgePrivilegedExecutor } from "./edge-privileged";

if (typeof (globalThis as any).location === "undefined") {
  (globalThis as any).location = { href: "https://gayuh-biolab.pages.dev/" };
}

export interface BiolabEnv {
  VAULT_R2: R2Bucket;
  NEXUS_KV?: KVNamespace;
  AI?: any;
  BIOLAB_SYNC_TOKEN: string;
  GEMINI_API_KEY?: string;
  GITHUB_DISPATCH_TOKEN?: string;
  GITHUB_REPO?: string;
}

const APP_DB_KEY = "biolab/state/app.db";
const BLOB_PREFIX = "biolab/blobs/";

let sqlJsSingleton: Promise<any> | null = null;
let cachedAppDbBytes: Uint8Array | null = null;
let cachedAppDbEtag: string | null = null;

function getSqlJs(wasmModule: WebAssembly.Module): Promise<any> {
  if (!sqlJsSingleton) {
    sqlJsSingleton = initSqlJs({
      locateFile: () => "sql-wasm.wasm",
      instantiateWasm(
        imports: WebAssembly.Imports,
        receiveInstance: (inst: WebAssembly.Instance, mod: WebAssembly.Module) => void,
      ) {
        WebAssembly.instantiate(wasmModule, imports).then((inst: any) => {
          const instance = inst instanceof WebAssembly.Instance ? inst : inst.instance;
          receiveInstance(instance, wasmModule);
        });
        return {};
      },
    });
  }
  return sqlJsSingleton;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signBlobUrl(secret: string, key: string, expEpochSec: number): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(`${key}:${expEpochSec}`));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function loadAppDbInstance(SQL: any, r2: R2Bucket): Promise<any> {
  const head = await r2.head(APP_DB_KEY);
  if (head && cachedAppDbBytes && cachedAppDbEtag === head.etag) {
    return new SQL.Database(cachedAppDbBytes.slice());
  }
  const obj = await r2.get(APP_DB_KEY);
  if (!obj) {
    return new SQL.Database();
  }
  const bytes = new Uint8Array(await obj.arrayBuffer());
  cachedAppDbBytes = bytes;
  cachedAppDbEtag = obj.etag;
  return new SQL.Database(bytes.slice());
}

function attachDrizzleBatch(db: any, sqlite: any, markMutated: () => void) {
  const origRun = sqlite.run.bind(sqlite);
  sqlite.run = (sql: string, params?: any) => {
    const upper = String(sql || "").trimStart().slice(0, 12).toUpperCase();
    if (
      upper.startsWith("INSERT") ||
      upper.startsWith("UPDATE") ||
      upper.startsWith("DELETE") ||
      upper.startsWith("REPLACE")
    ) {
      markMutated();
    }
    return origRun(sql, params);
  };

  const origExec = sqlite.exec.bind(sqlite);
  sqlite.exec = (sql: string, params?: any) => {
    const upper = String(sql || "").trimStart().slice(0, 12).toUpperCase();
    if (
      upper.startsWith("INSERT") ||
      upper.startsWith("UPDATE") ||
      upper.startsWith("DELETE") ||
      upper.startsWith("REPLACE")
    ) {
      markMutated();
    }
    return origExec(sql, params);
  };

  db.batch = async (queries: any[]) => {
    origRun("BEGIN");
    try {
      const results = [];
      for (const q of queries) {
        results.push(await q);
      }
      origRun("COMMIT");
      markMutated();
      return results;
    } catch (err) {
      try {
        origRun("ROLLBACK");
      } catch {}
      throw err;
    }
  };

  return db;
}

async function completeInference(
  env: BiolabEnv,
  prompt: string,
  opts?: { system?: string; timeout_secs?: number },
): Promise<string> {
  const systemText = opts?.system || "Anda adalah asisten analitik kesehatan Gayuh BioLab.";

  if (env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
          }),
        },
      );
      if (res.ok) {
        const j = (await res.json()) as any;
        const txt = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
        if (txt.trim()) return txt.trim();
      }
    } catch {}
  }

  if (env.AI) {
    const aiOut = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [
        { role: "system", content: systemText },
        { role: "user", content: prompt },
      ],
      max_tokens: 1800,
      temperature: 0.2,
    });
    const text = typeof aiOut?.response === "string" ? aiOut.response : "";
    if (text.trim()) return text.trim();
  }

  throw new Error("Layanan inferensi AI belum tersedia");
}

async function triggerGithubSyncWorkflow(
  env: BiolabEnv,
  instruction: string,
  opts?: { expectsAction?: string; dedupeKey?: string },
): Promise<{ ok: boolean; taskId: string | null }> {
  const ghToken = (env.GITHUB_DISPATCH_TOKEN || "").trim();
  const repo = (env.GITHUB_REPO || "gayuhtriha/gayuh_personal_biolab").trim();
  if (!ghToken) {
    return { ok: false, taskId: null };
  }

  const daysMatch = /--days\s+(\d+)/.exec(instruction);
  const trigMatch = /--trigger\s+([a-zA-Z0-9_-]+)/.exec(instruction);
  const days = daysMatch?.[1] || "0";
  const trigger = trigMatch?.[1] || "manual";

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/biolab-sync.yml/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Gayuh-BioLab-Cloudflare-Pages/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        ref: "main",
        inputs: { trigger, days },
      }),
    },
  );

  if (res.status === 204 || res.ok) {
    return { ok: true, taskId: `gh-actions-${opts?.dedupeKey || Date.now()}` };
  }
  return { ok: false, taskId: null };
}

export async function runActionWithContext(
  env: BiolabEnv,
  wasmModule: WebAssembly.Module,
  originUrl: string,
  actionName: string,
  rawArgs: unknown,
): Promise<{ status: number; body: unknown }> {
  const actionDef = (Actions as Record<string, any>)[actionName];
  if (!actionDef) {
    return { status: 404, body: { error: `Action tidak ditemukan: ${actionName}` } };
  }

  const parsed = actionDef.request.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: "Argumen action tidak valid", issues: parsed.error.issues },
    };
  }

  const SQL = await getSqlJs(wasmModule);
  const sqlite = await loadAppDbInstance(SQL, env.VAULT_R2);
  let dbMutated = false;
  const drizzleDb = attachDrizzleBatch(drizzle(sqlite, { schema }), sqlite, () => {
    dbMutated = true;
  });

  const execPriv = createEdgePrivilegedExecutor(env.VAULT_R2, async (bytes: Uint8Array) => new SQL.Database(bytes));

  const ctx: Ctx = {
    db() {
      return drizzleDb;
    },
    invalidateQueries() {
      dbMutated = true;
    },
    executePrivileged(contract, args) {
      return execPriv(contract, args);
    },
    blobs: {
      async head(key: string) {
        const h = await env.VAULT_R2.head(`${BLOB_PREFIX}${key}`);
        return h ? { sizeBytes: h.size } : null;
      },
      async put(key: string, bytes: Uint8Array, opts?: { contentType?: string }) {
        await env.VAULT_R2.put(`${BLOB_PREFIX}${key}`, bytes, {
          httpMetadata: { contentType: opts?.contentType || "application/octet-stream" },
        });
      },
      async getUrl(key: string) {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const sig = await signBlobUrl(env.BIOLAB_SYNC_TOKEN, key, exp);
        return `${originUrl}/api/blob?key=${encodeURIComponent(key)}&exp=${exp}&sig=${sig}`;
      },
    },
    inference: {
      async complete(prompt: string, opts?: any) {
        return (await completeInference(env, prompt, opts)) as any;
      },
    },
    agent: {
      async spawnTask(instruction: string, opts?: any) {
        return triggerGithubSyncWorkflow(env, instruction, opts);
      },
    },
  };

  try {
    const out = await actionDef.handler(ctx, parsed.data);
    if (dbMutated) {
      const exported: Uint8Array = sqlite.export();
      const putObj = await env.VAULT_R2.put(APP_DB_KEY, exported, {
        httpMetadata: { contentType: "application/x-sqlite3" },
      });
      cachedAppDbBytes = exported;
      cachedAppDbEtag = putObj?.etag ?? null;
    }
    return { status: 200, body: out };
  } finally {
    sqlite.close();
  }
}

export async function handleActionsHttp(
  request: Request,
  env: BiolabEnv,
  wasmModule: WebAssembly.Module,
): Promise<Response> {
  const token = (request.headers.get("X-Biolab-Token") || "").trim();
  if (!timingSafeEqualStr(token, (env.BIOLAB_SYNC_TOKEN || "").trim())) {
    return Response.json({ error: "Unauthorized BioLab session" }, { status: 401 });
  }

  const payload = (await request.json().catch(() => null)) as { action?: string; args?: unknown } | null;
  if (!payload || typeof payload.action !== "string") {
    return Response.json({ error: "Payload wajib memuat { action, args }" }, { status: 400 });
  }

  const originUrl = new URL(request.url).origin;
  try {
    const result = await runActionWithContext(env, wasmModule, originUrl, payload.action, payload.args ?? {});
    return Response.json(result.body, { status: result.status });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 },
    );
  }
}

export async function handleBlobHttp(request: Request, env: BiolabEnv): Promise<Response> {
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || "";
  const exp = Number(url.searchParams.get("exp") || "0");
  const sig = url.searchParams.get("sig") || "";

  if (!key || !exp || !sig || exp < Math.floor(Date.now() / 1000)) {
    return Response.json({ error: "Tautan unduhan kadaluarsa atau tidak sah" }, { status: 401 });
  }

  const expectedSig = await signBlobUrl((env.BIOLAB_SYNC_TOKEN || "").trim(), key, exp);
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return Response.json({ error: "Signature unduhan tidak cocok" }, { status: 401 });
  }

  const obj = await env.VAULT_R2.get(`${BLOB_PREFIX}${key}`);
  if (!obj) {
    return Response.json({ error: "Berkas tidak ditemukan di VAULT_R2" }, { status: 404 });
  }

  const fname = key.split("/").pop() || "laporan.pdf";
  return new Response(obj.body, {
    status: 200,
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "application/pdf",
      "Content-Disposition": `inline; filename="${fname}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}

export async function handlePromoteLatestHttp(
  request: Request,
  env: BiolabEnv,
  wasmModule: WebAssembly.Module,
): Promise<Response> {
  const token = (request.headers.get("X-Biolab-Token") || "").trim();
  if (!timingSafeEqualStr(token, (env.BIOLAB_SYNC_TOKEN || "").trim())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { sync_id?: number };
  let syncId = Number(body.sync_id || 0);
  if (!syncId) {
    const stObj = await env.VAULT_R2.get("biolab/state/sync_status.json");
    if (stObj) {
      const st = JSON.parse(await stObj.text()) as { syncId?: number };
      syncId = Number(st.syncId || 0);
    }
  }
  if (!syncId) {
    return Response.json({ ok: false, error: "sync_id tidak ditemukan" }, { status: 400 });
  }

  const originUrl = new URL(request.url).origin;
  const res = await runActionWithContext(env, wasmModule, originUrl, "saveSnapshotByRef", { syncId });
  return Response.json(res.body, { status: res.status });
}
