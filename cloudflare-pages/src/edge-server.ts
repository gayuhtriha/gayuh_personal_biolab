import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs from "sql.js";
import { Actions } from "../../space/server/src/actions";
import {
  SYNC_STATUS_KOSONG,
  finishRunRecord,
  parseSyncStatusLive,
  readDiagnostics,
  syncStatusLiveShape,
  writeDiagnostics,
} from "../../space/server/src/lib/libS21";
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
  NEXUS_BASE_URL?: string;
  GEMINI_API_KEY?: string;
  GITHUB_DISPATCH_TOKEN?: string;
  GITHUB_REPO?: string;
}

const APP_DB_KEY = "biolab/state/app.db";
const BLOB_PREFIX = "biolab/blobs/";
const QUEUE_RESOLUTIONS_KEY = "biolab/state/queue_resolutions.json";
const MUTATING_SQL_RE = /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP)\b/i;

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

async function loadAppDbInstance(SQL: any, r2: R2Bucket): Promise<{ db: any; etag: string | null }> {
  const head = await r2.head(APP_DB_KEY);
  if (head && cachedAppDbBytes && cachedAppDbEtag === head.etag) {
    return { db: new SQL.Database(cachedAppDbBytes.slice()), etag: head.etag };
  }
  const obj = await r2.get(APP_DB_KEY);
  if (!obj) {
    return { db: new SQL.Database(), etag: null };
  }
  const bytes = new Uint8Array(await obj.arrayBuffer());
  cachedAppDbBytes = bytes;
  cachedAppDbEtag = obj.etag;
  return { db: new SQL.Database(bytes.slice()), etag: obj.etag };
}

async function persistAppDbWithEtagGuard(
  r2: R2Bucket,
  exported: Uint8Array,
  expectedEtag: string | null,
): Promise<{ saved: boolean; etag: string | null }> {
  if (expectedEtag) {
    const conditionalObj = await r2.put(APP_DB_KEY, exported, {
      httpMetadata: { contentType: "application/x-sqlite3" },
      onlyIf: { etagMatches: expectedEtag },
    });
    if (!conditionalObj) {
      cachedAppDbBytes = null;
      cachedAppDbEtag = null;
      return { saved: false, etag: null };
    }
    cachedAppDbBytes = exported;
    cachedAppDbEtag = conditionalObj.etag ?? null;
    return { saved: true, etag: cachedAppDbEtag };
  }
  const putObj = await r2.put(APP_DB_KEY, exported, {
    httpMetadata: { contentType: "application/x-sqlite3" },
  });
  cachedAppDbBytes = exported;
  cachedAppDbEtag = putObj?.etag ?? null;
  return { saved: true, etag: cachedAppDbEtag };
}

function attachDrizzleBatch(db: any, sqlite: any, markMutated: () => void) {
  const origRun = sqlite.run.bind(sqlite);
  sqlite.run = (sql: string, params?: any) => {
    if (MUTATING_SQL_RE.test(String(sql || ""))) {
      markMutated();
    }
    return origRun(sql, params);
  };

  const origExec = sqlite.exec.bind(sqlite);
  sqlite.exec = (sql: string, params?: any) => {
    if (MUTATING_SQL_RE.test(String(sql || ""))) {
      markMutated();
    }
    return origExec(sql, params);
  };

  const origPrepare = sqlite.prepare.bind(sqlite);
  sqlite.prepare = (sql: string, params?: any) => {
    const stmt = origPrepare(sql, params);
    if (MUTATING_SQL_RE.test(String(sql || ""))) {
      const origStmtRun = stmt.run.bind(stmt);
      stmt.run = (p?: any) => {
        markMutated();
        return origStmtRun(p);
      };
      const origStmtStep = stmt.step.bind(stmt);
      stmt.step = () => {
        markMutated();
        return origStmtStep();
      };
    }
    return stmt;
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

function stripAndroidDynamicFooter(q: string): string {
  return q.replace(/\s*\[Mode:\s*(?:Teks|Suara)[\s\S]*?\]\s*$/i, "").trim();
}

function extractRawQuestionFromPrompt(prompt: string): string {
  const m1 = /PERTANYAAN\s+(?:TERBARU\s+)?PENGGUNA(?:\s*\([^)]*\))?:\s*\n([\s\S]+?)(?:\n\nJawab pertanyaan|\n\n===|$)/i.exec(prompt);
  if (m1?.[1]?.trim()) return stripAndroidDynamicFooter(m1[1].trim()).slice(0, 1000);
  const cleaned = stripAndroidDynamicFooter(prompt.trim());
  const lines = cleaned.split("\n").map((l) => l.trim()).filter((l) => l && !/^Jawab pertanyaan/i.test(l));
  return (lines[lines.length - 1] || cleaned).slice(0, 1000);
}

function buildCompactExtraContextForNexus(prompt: string, rawQuestion: string, systemText: string): string | null {
  if (prompt.length <= rawQuestion.length + 30) return null;
  const maxTotal = 18_000;
  const bodySlice =
    prompt.length <= maxTotal
      ? prompt
      : `${prompt.slice(0, 11_500)}\n...[DIPADATKAN]...\n${prompt.slice(-5_500)}`;
  return `[ATURAN KONTEKS BIOLAB]: Gunakan HANYA angka resmi yang tertulis pada bahan konteks; jangan menyebut metrik yang tidak diekspos Garmin (seperti VO2max atau usia kebugaran) jika tidak ada di konteks.\n${systemText.slice(0, 900)}\n\n${bodySlice}`;
}

async function completeInference(
  env: BiolabEnv,
  prompt: string,
  opts?: { system?: string; timeout_secs?: number; unhinged?: boolean },
): Promise<{ text: string; councilBadge: string | null }> {
  const systemText = opts?.system || "Anda adalah asisten analitik kesehatan Gayuh BioLab.";
  const nexusBase = (env.NEXUS_BASE_URL || "https://tricore-nexus.pages.dev").trim().replace(/\/+$/, "");
  const syncToken = (env.BIOLAB_SYNC_TOKEN || "").trim();

  if (syncToken && nexusBase) {
    try {
      const rawQuestion = extractRawQuestionFromPrompt(prompt);
      const layerMode = prompt.includes("Layer 3") ? "layer_3_history" : "layer_1_2";
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 45_000);
      try {
        // SRV-BUG-06 Fix: Pass clean question + surface:"gayuh_health" + extra_context so Nexus v1.6.0 routes & caches cleanly!
        const nxsRes = await fetch(`${nexusBase}/v1/biolab-chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Biolab-Token": syncToken,
          },
          body: JSON.stringify({
            surface: "gayuh_health",
            question: rawQuestion,
            raw_question: rawQuestion,
            extra_context: buildCompactExtraContextForNexus(prompt, rawQuestion, systemText),
            system_instruction: systemText,
            layer_mode: layerMode,
            unhinged: Boolean(opts?.unhinged),
            log_to_vault: true,
          }),
          signal: ctrl.signal,
        });
        if (nxsRes.ok) {
          const data = (await nxsRes.json()) as {
            ok?: boolean;
            answer?: string;
            council_badge?: string;
            lead_model?: string;
          };
          if (data?.ok && typeof data.answer === "string" && data.answer.trim()) {
            return {
              text: data.answer.trim(),
              councilBadge: data.council_badge || data.lead_model || "nexus",
            };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fallback if Nexus endpoint is transiently unreachable
    }
  }

  if (env.GEMINI_API_KEY) {
    for (const gemModel of ["gemini-3.5-flash-lite", "gemini-2.0-flash"]) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${gemModel}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY,
            },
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
          if (txt.trim()) return { text: txt.trim(), councilBadge: `nexus:${gemModel}` };
        }
      } catch {}
    }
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
    if (text.trim()) return { text: text.trim(), councilBadge: "nexus:Llama-3.3-70B" };
  }

  throw new Error("Layanan inferensi AI belum tersedia");
}

function parseLayer3CliParamsToQueryArgs(cliParams: string): Record<string, any> {
  const p = cliParams.trim();
  let m = /^--date\s+(\S+)/.exec(p);
  if (m) return { operation: "queryHistoryReadOnly", kind: "date", date: m[1] };

  m = /^--activities-on\s+(\S+)/.exec(p);
  if (m) return { operation: "queryHistoryReadOnly", kind: "activitiesOn", date: m[1] };

  m = /^--month\s+(\S+)/.exec(p);
  if (m) return { operation: "queryHistoryReadOnly", kind: "month", month: m[1] };

  if (p.startsWith("--records")) {
    return { operation: "queryHistoryReadOnly", kind: "records" };
  }

  m = /^--(best|worst)\s+(\S+)/.exec(p);
  if (m) return { operation: "queryHistoryReadOnly", kind: m[1], recordKey: m[2] };

  m = /^--range\s+(\S+)\s+(\S+)(?:\s+--metric\s+(\S+))?/.exec(p);
  if (m) {
    return {
      operation: "queryHistoryReadOnly",
      kind: "range",
      start: m[1],
      end: m[2],
      metric: m[3] || "steps",
    };
  }

  m = /^--tren\s+(\S+)\s+(\S+)\s+(\S+)/.exec(p);
  if (m) {
    return {
      operation: "queryHistoryReadOnly",
      kind: "tren",
      metric: m[1],
      start: m[2],
      end: m[3],
    };
  }

  m = /^--banding\s+(\S+)\s+(\S+)/.exec(p);
  if (m) {
    return {
      operation: "queryHistoryReadOnly",
      kind: "banding",
      metric: m[1],
      start: "2026-10-01",
      end: m[2],
    };
  }

  return { operation: "queryHistoryReadOnly", kind: "records" };
}

async function triggerGithubSyncWorkflow(
  env: BiolabEnv,
  instruction: string,
  opts?: { expectsAction?: string; dedupeKey?: string; extraCmd?: string },
): Promise<{ ok: boolean; taskId: string | null }> {
  const ghToken = (env.GITHUB_DISPATCH_TOKEN || "").trim();
  const repo = (env.GITHUB_REPO || "gayuhtriha/gayuh_personal_biolab").trim();
  if (!ghToken) {
    return { ok: false, taskId: null };
  }

  const daysMatch = /sync\.py[^\n]*?--days\s+(\d+)/.exec(instruction);
  const trigMatch = /sync\.py[^\n]*?--trigger\s+(manual|otomatis-susulan|otomatis|dibuka)\b/.exec(instruction);
  const days = daysMatch?.[1] || "0";
  const trigger = trigMatch?.[1] || "manual";
  const extraCmd = (opts?.extraCmd || "").trim();

  const inputs: Record<string, string> = { trigger, days };
  if (extraCmd) {
    inputs.extra_cmd = extraCmd;
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/biolab-sync.yml/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Gayuh-BioLab-Cloudflare-Pages/1.6.1",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        ref: "main",
        inputs,
      }),
    },
  );

  if (res.status === 204 || res.ok) {
    return { ok: true, taskId: `gh-actions-${opts?.dedupeKey || Date.now()}` };
  }
  return { ok: false, taskId: null };
}

function nowJakartaIsoEdge(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().replace("Z", "+07:00");
}

function buildCtxForSqlite(
  env: BiolabEnv,
  sqlite: any,
  originUrl: string,
  SQL: any,
  onMutate: () => void,
  onCouncilBadge: (b: string | null) => void,
  isUnhingedArg = false,
): Ctx {
  const drizzleDb = attachDrizzleBatch(drizzle(sqlite, { schema }), sqlite, onMutate);
  const execPriv = createEdgePrivilegedExecutor(env.VAULT_R2, async (bytes: Uint8Array) => new SQL.Database(bytes));

  const ctxObj: Ctx = {
    db() {
      return drizzleDb;
    },
    invalidateQueries() {
      onMutate();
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
        const out = await completeInference(env, prompt, { ...opts, unhinged: isUnhingedArg });
        onCouncilBadge(out.councilBadge);
        return out.text as any;
      },
    },
    agent: {
      async spawnTask(instruction: string, opts?: any) {
        const dedupeKey = String(opts?.dedupeKey || "");

        if (opts?.expectsAction === "saveHistoryResult") {
          const reqMatch = /requestId persis "([^"]+)"/.exec(instruction);
          const cliMatch = /query_history\.py\s+([^\n—]+?)(?:\s+—|\n|$)/.exec(instruction);
          if (reqMatch?.[1] && cliMatch?.[1]) {
            try {
              const qArgs = parseLayer3CliParamsToQueryArgs(cliMatch[1]);
              const qRes = (await execPriv("execPipelineTool", qArgs)) as {
                ok?: boolean;
                stdoutJson?: string | null;
              };
              const resultJson =
                qRes?.ok && qRes.stdoutJson
                  ? qRes.stdoutJson
                  : JSON.stringify({ found: false, note: "Query historis kosong." });
              sqlite.run(
                "UPDATE history_queries SET status = 'done', result_json = ?, updated_at = ? WHERE id = ?",
                [resultJson, Date.now(), reqMatch[1]],
              );
              onMutate();
              return { ok: true, taskId: `edge-layer3-${reqMatch[1]}` };
            } catch {
              sqlite.run(
                "UPDATE history_queries SET status = 'done', result_json = ?, updated_at = ? WHERE id = ?",
                [JSON.stringify({ found: false, note: "Query historis gagal dijalankan." }), Date.now(), reqMatch[1]],
              );
              onMutate();
              return { ok: true, taskId: `edge-layer3-err-${reqMatch[1]}` };
            }
          }
        }

        if (dedupeKey.startsWith("garmin-key-expiry-")) {
          const runMatch = /runId persis "([^"]+)"/.exec(instruction);
          const dateMatch = /keyExpiryDate menjadi "(\d{4}-\d{2}-\d{2})"/.exec(instruction);
          const runId = runMatch?.[1] || dedupeKey.replace(/^garmin-key-expiry-/, "");
          if (dateMatch?.[1]) {
            try {
              const cfgObj = await env.VAULT_R2.get("biolab/state/config.json");
              if (cfgObj) {
                const cfg = JSON.parse(await cfgObj.text()) as Record<string, any>;
                cfg.keyExpiryDate = dateMatch[1];
                cfg.meta = {
                  ...(cfg.meta || {}),
                  updatedAt: nowJakartaIsoEdge(),
                  source: "pengaturan",
                  reason: `Selaraskan keyExpiryDate ${dateMatch[1]}`,
                };
                await env.VAULT_R2.put("biolab/state/config.json", `${JSON.stringify(cfg, null, 2)}\n`, {
                  httpMetadata: { contentType: "application/json" },
                });
              }
              await finishRunRecord(
                ctxObj,
                runId,
                "selesai",
                `Tanggal kedaluwarsa key (${dateMatch[1]}) diselaraskan langsung ke VAULT_R2.`,
              );
              onMutate();
              return { ok: true, taskId: `edge-key-expiry-${runId}` };
            } catch (err) {
              await finishRunRecord(
                ctxObj,
                runId,
                "gagal",
                `Gagal menyelaraskan tanggal kedaluwarsa key: ${err instanceof Error ? err.message : String(err)}`,
              );
              onMutate();
              return { ok: false, taskId: null };
            }
          }
        }

        if (dedupeKey.startsWith("garmin-pipeline-tests-rerun-")) {
          const runMatch = /runId persis "([^"]+)"/.exec(instruction);
          const runId = runMatch?.[1] || dedupeKey.replace(/^garmin-pipeline-tests-rerun-/, "");
          try {
            const saveTestsDef = (Actions as Record<string, any>).savePipelineTestsByRef;
            await saveTestsDef.handler(ctxObj, { runId });
            onMutate();
            return { ok: true, taskId: `edge-tests-reload-${runId}` };
          } catch (err) {
            await finishRunRecord(
              ctxObj,
              runId,
              "gagal",
              `Gagal memuat ulang hasil tes pipeline: ${err instanceof Error ? err.message : String(err)}`,
            );
            onMutate();
            return { ok: false, taskId: null };
          }
        }

        if (instruction.includes("DILARANG KERAS: menjalankan sync.py")) {
          const syncMatch = /syncId berkas itu (\d+)/.exec(instruction);
          const runMatch = /runId persis "([^"]+)"/.exec(instruction);
          const syncId = Number(syncMatch?.[1] || 0);
          const runId = runMatch?.[1] || "";
          if (syncId > 0 && runId) {
            try {
              const saveDef = (Actions as Record<string, any>).saveSnapshotByRef;
              const saveRes = await saveDef.handler(ctxObj, { syncId, runId });
              if (saveRes?.ok) {
                await finishRunRecord(
                  ctxObj,
                  runId,
                  "selesai",
                  `Hasil sinkron #${syncId} yang sudah terbit berhasil dimuat langsung dari Cloudflare R2.`,
                );
              }
              onMutate();
              return { ok: true, taskId: `edge-load-sync-${syncId}` };
            } catch (err) {
              await finishRunRecord(
                ctxObj,
                runId,
                "gagal",
                `Gagal memuat snapshot #${syncId}: ${err instanceof Error ? err.message : String(err)}`,
              );
              onMutate();
              return { ok: false, taskId: null };
            }
          }
        }

        if (dedupeKey.startsWith("garmin-accept-drop-") || instruction.includes("sync.py --accept-drop")) {
          return triggerGithubSyncWorkflow(env, instruction, { ...opts, extraCmd: "accept-drop" });
        }

        if (dedupeKey.startsWith("garmin-kelengkapan-")) {
          const compMatch = /completeness\.py\s+([^\n—]+?)(?:\s+—|\n|$)/.exec(instruction);
          if (compMatch?.[1]) {
            return triggerGithubSyncWorkflow(env, instruction, {
              ...opts,
              extraCmd: `completeness:${compMatch[1].trim()}`,
            });
          }
        }

        return triggerGithubSyncWorkflow(env, instruction, opts);
      },
    },
  };

  return ctxObj;
}

/* SRV-BUG-06 Fast-Path (<60 ms): Direct R2 read for getSyncStatus without booting sql.js WASM! */
async function fastReadSyncStatus(r2: R2Bucket): Promise<unknown> {
  try {
    const obj = await r2.get("biolab/state/sync_status.json");
    if (!obj) return SYNC_STATUS_KOSONG;
    const text = await obj.text();
    const parsed = parseSyncStatusLive(text) ?? SYNC_STATUS_KOSONG;
    const checked = syncStatusLiveShape.safeParse(parsed);
    return checked.success ? checked.data : SYNC_STATUS_KOSONG;
  } catch {
    return SYNC_STATUS_KOSONG;
  }
}

/* SRV-FEAT-03 Fast-Path (<80 ms): Read full 69+ days longitudinal series directly from snapshot.json in R2! */
async function fastReadLongitudinalSeries(r2: R2Bucket, rawArgs: any): Promise<{ status: number; body: unknown }> {
  const obj = await r2.get("biolab/state/snapshot.json");
  if (!obj) {
    return { status: 404, body: { ok: false, error: "snapshot.json belum tersedia di VAULT_R2" } };
  }
  const snap = (await obj.json()) as Record<string, any>;
  const limitDays = Math.max(7, Math.min(365, Number(rawArgs?.days) || 365));
  const daysByDate = new Map<string, Record<string, any>>();
  if (Array.isArray(snap.days)) {
    for (const d of snap.days) {
      if (d?.date) daysByDate.set(String(d.date), d);
    }
  }

  const compactStr = typeof snap.dailyHistoryCompact === "string" ? snap.dailyHistoryCompact : "";
  const series: Array<Record<string, unknown>> = [];
  for (const rawLine of compactStr.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("TANGGAL|")) continue;
    const cols = line.split("|");
    const date = (cols[0] || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const numOrNull = (v?: string) => {
      const s = (v || "").trim();
      if (!s || s === "-") return null;
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    };
    const dFull = daysByDate.get(date);
    series.push({
      date,
      hrv_ms: numOrNull(cols[1]),
      rhr_bpm: numOrNull(cols[2]),
      sleep_hours: numOrNull(cols[3]),
      sleep_score: numOrNull(cols[4]),
      stress_avg: numOrNull(cols[5]),
      steps: dFull?.steps ?? null,
      body_battery_max: dFull?.bodyBatteryMax ?? null,
      sport: (cols[6] || "-") === "-" ? null : cols[6]!.trim(),
      event: (cols[7] || "-") === "-" ? null : cols[7]!.trim(),
    });
  }

  const sliced = series.slice(-limitDays);
  return {
    status: 200,
    body: {
      ok: true,
      version: "1.6.1",
      generatedForDate: snap.generatedForDate ?? null,
      totalDays: sliced.length,
      firstDate: sliced[0]?.date ?? null,
      lastDate: sliced[sliced.length - 1]?.date ?? null,
      series: sliced,
      monthlyAggregates: snap.monthlyAggregates ?? [],
      kesiapan: snap.kesiapan ?? null,
      pitaHrv: snap.pitaHrv ?? null,
      bebanLatihan: snap.bebanLatihan ?? null,
      dailyHistoryCompact: compactStr,
    },
  };
}

export async function runActionWithContext(
  env: BiolabEnv,
  wasmModule: WebAssembly.Module,
  originUrl: string,
  actionName: string,
  rawArgs: unknown,
): Promise<{ status: number; body: unknown }> {
  const effectiveActionName = actionName === "triggerSync" ? "refreshFromGarmin" : actionName;

  if (effectiveActionName === "getSyncStatus") {
    return { status: 200, body: await fastReadSyncStatus(env.VAULT_R2) };
  }

  if (effectiveActionName === "getLongitudinalSeries") {
    return fastReadLongitudinalSeries(env.VAULT_R2, rawArgs);
  }

  const actionDef = (Actions as Record<string, any>)[effectiveActionName];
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

  for (let attempt = 0; attempt < 2; attempt++) {
    const { db: sqlite, etag: loadedEtag } = await loadAppDbInstance(SQL, env.VAULT_R2);
    let dbMutated = false;
    let lastCouncilBadge: string | null = null;
    const isUnhingedArg = Boolean((parsed.data as any)?.unhinged);

    const ctx = buildCtxForSqlite(
      env,
      sqlite,
      originUrl,
      SQL,
      () => {
        dbMutated = true;
      },
      (b) => {
        lastCouncilBadge = b;
      },
      isUnhingedArg,
    );

    try {
      const out = (await actionDef.handler(ctx, parsed.data)) as any;
      if (
        lastCouncilBadge &&
        (effectiveActionName === "askAi" || effectiveActionName === "answerFromHistory") &&
        out &&
        typeof out === "object"
      ) {
        try {
          sqlite.run(
            "UPDATE chat_messages SET origin = ? WHERE id = (SELECT MAX(id) FROM chat_messages WHERE role = 'assistant')",
            [lastCouncilBadge],
          );
          dbMutated = true;
          if (out.assistantMessage && typeof out.assistantMessage === "object") {
            out.assistantMessage.origin = lastCouncilBadge;
          }
        } catch {}
      }

      if (dbMutated) {
        const exported: Uint8Array = sqlite.export();
        const persisted = await persistAppDbWithEtagGuard(
          env.VAULT_R2,
          exported,
          attempt === 0 ? loadedEtag : null,
        );
        if (!persisted.saved && attempt === 0) {
          // Concurrent /api/promote-latest updated app.db; retry once cleanly on fresh app.db!
          continue;
        }
      }
      return { status: 200, body: out };
    } finally {
      sqlite.close();
    }
  }

  return { status: 500, body: { error: "Konflik penulisan konkuren pada app.db" } };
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

function toSafeIso(val: unknown, fallbackIso: string): string {
  if (typeof val === "string" && val.trim()) {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return fallbackIso;
}

interface QueueResolutionItem {
  id: string;
  status: "diterapkan" | "ditolak";
  message?: string | null;
}

interface QueueResolutionsPayload {
  settings?: QueueResolutionItem | null;
  lifeEvents?: QueueResolutionItem[];
  healthRecords?: QueueResolutionItem[];
  extraMode?: string | null;
  extraMessage?: string | null;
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
  const stObj = await env.VAULT_R2.get("biolab/state/sync_status.json");
  const stRaw = stObj ? ((await stObj.json().catch(() => ({}))) as Record<string, any>) : {};

  const qResObj = await env.VAULT_R2.get(QUEUE_RESOLUTIONS_KEY);
  const qRes = qResObj
    ? ((await qResObj.json().catch(() => null)) as QueueResolutionsPayload | null)
    : null;

  const syncId = Number(body.sync_id || stRaw.syncId || 0);
  if (!syncId) {
    return Response.json({ ok: false, error: "sync_id tidak ditemukan" }, { status: 400 });
  }

  const originUrl = new URL(request.url).origin;
  const SQL = await getSqlJs(wasmModule);

  for (let attempt = 0; attempt < 2; attempt++) {
    const { db: sqlite, etag: loadedEtag } = await loadAppDbInstance(SQL, env.VAULT_R2);
    let dbMutated = false;

    const ctx = buildCtxForSqlite(
      env,
      sqlite,
      originUrl,
      SQL,
      () => {
        dbMutated = true;
      },
      () => {},
      false,
    );

    try {
      if (qRes) {
        if (qRes.settings?.id) {
          const markSetDef = (Actions as Record<string, any>).markSettingsRequest;
          await markSetDef.handler(ctx, {
            requestId: qRes.settings.id,
            status: qRes.settings.status,
            ...(qRes.settings.message ? { message: qRes.settings.message } : {}),
          });
        }
        for (const item of qRes.lifeEvents || []) {
          if (item?.id) {
            const resLifeDef = (Actions as Record<string, any>).resolveLifeEventRequest;
            await resLifeDef.handler(ctx, {
              requestId: item.id,
              status: item.status,
              ...(item.message ? { message: item.message } : {}),
            });
          }
        }
        for (const item of qRes.healthRecords || []) {
          if (item?.id) {
            const resMedDef = (Actions as Record<string, any>).resolveHealthRecordRequest;
            await resMedDef.handler(ctx, {
              requestId: item.id,
              status: item.status,
              ...(item.message ? { message: item.message } : {}),
            });
          }
        }
      }

      const diagBefore = await readDiagnostics(ctx);

      if (qRes?.extraMode === "accept-drop") {
        const acceptRun = diagBefore.runs.find((r) => r.kind === "accept" && r.status === "berjalan");
        if (acceptRun) {
          const finDef = (Actions as Record<string, any>).finishRun;
          await finDef.handler(ctx, {
            runId: acceptRun.id,
            status: "selesai",
            message: qRes.extraMessage || "Baseline G01 berhasil diperbarui lewat sync.py --accept-drop.",
            gateAccepted: true,
          });
        }
      } else if (qRes?.extraMode?.startsWith("completeness:")) {
        const kompRun = diagBefore.runs.find((r) => r.kind === "kelengkapan" && r.status === "berjalan");
        if (kompRun) {
          const saveTestsDef = (Actions as Record<string, any>).savePipelineTestsByRef;
          await saveTestsDef.handler(ctx, { runId: kompRun.id });
        }
      }

      const activeRun =
        diagBefore.runs.find(
          (r) => (r.kind === "refresh" || r.kind === "resync") && r.status === "berjalan",
        ) ?? null;

      const nowIso = new Date().toISOString();
      const startedIso = toSafeIso(stRaw.startedAt, activeRun?.startedAt || nowIso);
      const finishedIso = toSafeIso(stRaw.finishedAt, nowIso);
      const trigRaw = String(stRaw.trigger || activeRun?.trigger || "otomatis");
      const trigger =
        trigRaw === "otomatis" || trigRaw === "dibuka" || trigRaw === "otomatis-susulan"
          ? trigRaw
          : "manual";
      const gateNorm =
        stRaw.gate === "blokir"
          ? "blokir"
          : stRaw.gate === "lulus_dengan_peringatan" || stRaw.gate === "peringatan"
          ? "lulus_dengan_peringatan"
          : "lulus";
      const isSuccess = stRaw.status !== "gagal" && gateNorm !== "blokir";

      let saveOut: any = null;
      if (isSuccess) {
        const saveDef = (Actions as Record<string, any>).saveSnapshotByRef;
        saveOut = await saveDef.handler(ctx, {
          syncId,
          ...(activeRun ? { runId: activeRun.id } : {}),
        });
      } else {
        const blockedDef = (Actions as Record<string, any>).saveBlockedRunTests;
        await blockedDef.handler(ctx, {});
      }

      const diagAfterSave = await readDiagnostics(ctx);
      const dayCountRow = sqlite.exec("SELECT COUNT(*) FROM daily_health")?.[0]?.values?.[0]?.[0];
      const actCountRow = sqlite.exec("SELECT COUNT(*) FROM activities")?.[0]?.values?.[0]?.[0];
      const metaGenRow = sqlite.exec("SELECT generated_for_date FROM snapshot_meta LIMIT 1")?.[0]?.values?.[0]?.[0];

      const daysCount = Number(saveOut?.days ?? dayCountRow ?? 14);
      const actsCount = Number(saveOut?.activities ?? actCountRow ?? 0);
      const genDate =
        (typeof metaGenRow === "string" && metaGenRow) ||
        (typeof stRaw.asOf === "string" && stRaw.asOf.slice(0, 10)) ||
        finishedIso.slice(0, 10);

      const pemicuLabel =
        trigger === "otomatis"
          ? "otomatis — terjadwal"
          : activeRun?.kind === "resync"
          ? `manual — sinkron ulang ${activeRun.days ?? 3} hari`
          : "manual — tombol Perbarui";
      const runMsg = isSuccess
        ? `Snapshot ${genDate} tersimpan (${daysCount} hari, ${actsCount} aktivitas) · Sinkron #${syncId} (${pemicuLabel}).`
        : `Sinkron #${syncId} tertahan di gerbang: ${String(stRaw.error || "periksa rincian di tab Diagnostik")}`;

      let updatedRuns = [...diagAfterSave.runs];
      if (activeRun) {
        updatedRuns = updatedRuns.map((r) =>
          r.id === activeRun.id
            ? {
                ...r,
                status: isSuccess ? ("selesai" as const) : ("gagal" as const),
                startedAt: startedIso,
                finishedAt: finishedIso,
                message: runMsg,
              }
            : r,
        );
      } else {
        const syntheticId = `run-sync-${syncId}`;
        const runLabel =
          trigger === "otomatis"
            ? `Sinkron otomatis #${syncId} (sync.py)`
            : `Perbarui data #${syncId} (sync.py)`;
        const newEntry = {
          id: syntheticId,
          kind: "refresh" as const,
          label: runLabel,
          status: isSuccess ? ("selesai" as const) : ("gagal" as const),
          startedAt: startedIso,
          finishedAt: finishedIso,
          message: runMsg,
          trigger: trigger as any,
          retryOf: null,
          retriedBy: null,
          days: null,
          followupDate: null,
        };
        updatedRuns = [newEntry, ...updatedRuns.filter((r) => r.id !== syntheticId)].slice(0, 30);
      }

      await writeDiagnostics(ctx, {
        runs: updatedRuns,
        lastGate: {
          status: gateNorm,
          blokirGagal: Array.isArray(stRaw.blokirGagal) ? stRaw.blokirGagal : [],
          peringatan: Array.isArray(stRaw.peringatan) ? stRaw.peringatan : [],
          missingRecords: stRaw.missingRecords ?? null,
          syncId,
          trigger,
          at: finishedIso,
          acceptedDrop: qRes?.extraMode === "accept-drop" ? true : false,
          blocked: gateNorm === "blokir" ? (stRaw.blocked ?? null) : null,
          ranAt: finishedIso,
        },
      });
      dbMutated = true;

      if (dbMutated) {
        const exported: Uint8Array = sqlite.export();
        const persisted = await persistAppDbWithEtagGuard(
          env.VAULT_R2,
          exported,
          attempt === 0 ? loadedEtag : null,
        );
        if (!persisted.saved && attempt === 0) {
          continue;
        }
      }

      if (qRes) {
        try {
          await env.VAULT_R2.delete(QUEUE_RESOLUTIONS_KEY);
        } catch {}
      }

      return Response.json({
        ok: isSuccess,
        syncId,
        days: daysCount,
        activities: actsCount,
        generatedForDate: genDate,
        runMessage: runMsg,
      });
    } finally {
      sqlite.close();
    }
  }

  return Response.json({ ok: false, error: "Konflik ETag pada promote-latest" }, { status: 500 });
}
