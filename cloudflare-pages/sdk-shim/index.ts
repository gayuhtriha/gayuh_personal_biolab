import { z } from "zod";

export { z };

export interface Ctx {
  db<TSchema = Record<string, unknown>>(): any;
  invalidateQueries(): void;
  executePrivileged<TReq, TRes>(
    contract: { _name?: string; request: z.ZodType<TReq>; response: z.ZodType<TRes> },
    args: TReq,
  ): Promise<TRes>;
  blobs: {
    head(key: string): Promise<{ sizeBytes: number } | null>;
    put(key: string, bytes: Uint8Array, opts?: { contentType?: string }): Promise<void>;
    getUrl(key: string): Promise<string>;
  };
  inference: {
    complete<TOut = string>(
      prompt: string,
      opts?: { system?: string; schema?: z.ZodType<TOut>; timeout_secs?: number },
    ): Promise<TOut>;
  };
  agent: {
    spawnTask(
      instruction: string,
      opts?: { expectsAction?: string; dedupeKey?: string },
    ): Promise<{ ok: boolean; taskId: string | null; error?: string }>;
  };
}

export interface ActionDef<TReq = any, TRes = any> {
  description?: string;
  request: z.ZodType<TReq>;
  response: z.ZodType<TRes>;
  privileged?: unknown[];
  handler: (ctx: Ctx, args: TReq) => Promise<TRes>;
}

export type ActionsModule = Record<string, ActionDef<any, any>>;

export function defineAction<TReq, TRes>(def: ActionDef<TReq, TRes>): ActionDef<TReq, TRes> {
  return def;
}

export function definePrivilegedContracts<
  T extends Record<string, { request: z.ZodType<any>; response: z.ZodType<any>; timeoutMs?: number }>,
>(contracts: T): { [K in keyof T]: T[K] & { _name: K } } {
  const out: any = {};
  for (const [k, v] of Object.entries(contracts)) {
    out[k] = { ...v, _name: k };
  }
  return out;
}

export function definePrivilegedHandlers<TContracts extends Record<string, any>>(
  _contracts: TContracts,
  handlers: Record<string, (args: any) => Promise<any>>,
) {
  return handlers;
}
