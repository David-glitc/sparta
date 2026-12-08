import { getCloudflareContext } from "@opennextjs/cloudflare";
import { field, optionalString } from "@/lib/json-guards";

export type Param = string | number | null;

export interface Stmt {
  sql: string;
  params: Param[];
}

export interface Db {
  all<T>(stmt: Stmt): Promise<T[]>;
  batch(stmts: Stmt[]): Promise<void>;
}

// D1 has no interactive transactions; a batch is its atomic unit. A DAO write that is handed a
// Batch joins it, otherwise it runs on its own, so repositories compose writes without nesting.
export class Batch {
  readonly stmts: Stmt[] = [];

  add(stmt: Stmt) {
    this.stmts.push(stmt);
  }
}

export function stmt(sql: string, ...params: Param[]): Stmt {
  return { sql, params };
}

export async function write(db: Db, s: Stmt, tx?: Batch): Promise<void> {
  if (tx) {
    tx.add(s);
    return;
  }

  await db.batch([s]);
}

interface D1Prepared {
  bind(...values: Param[]): D1Prepared;
  // Mirrors D1's own signature: the caller names the row type of its SELECT.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  all<T>(): Promise<{ results?: T[] }>;
}

interface D1Binding {
  prepare(sql: string): D1Prepared;
  batch(stmts: D1Prepared[]): Promise<unknown>;
}

function nativeBinding(): D1Binding | null {
  try {
    const env = getCloudflareContext().env as Record<string, unknown> | undefined;
    const db = env?.SPARTA_DB as D1Binding | undefined;

    return db && typeof db.prepare === "function" ? db : null;
  } catch {
    return null;
  }
}

function bindingDb(binding: D1Binding): Db {
  const prepare = (s: Stmt) => (s.params.length ? binding.prepare(s.sql).bind(...s.params) : binding.prepare(s.sql));

  return {
    async all<T>(s: Stmt) {
      const res = await prepare(s).all<T>();

      return res.results ?? [];
    },
    async batch(stmts: Stmt[]) {
      if (stmts.length === 0) return;
      await binding.batch(stmts.map(prepare));
    },
  };
}

function restDb(accountId: string, token: string, databaseId: string): Db {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;

  const run = async <T>(s: Stmt): Promise<T[]> => {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ sql: s.sql, params: s.params }),
      signal: AbortSignal.timeout(8000),
    });
    const json: unknown = await res.json();
    if (!res.ok || field(json, "success") !== true) {
      throw new Error(`d1 rest: ${optionalString(field(json, "errors", "0", "message")) ?? res.status}`);
    }
    const rows = field(json, "result", "0", "results");
    if (!Array.isArray(rows)) throw new Error("d1 rest: reply had no results list");

    // The rows come from our own SELECT; the caller names their type, exactly as with the D1 binding above.
    return rows as T[];
  };

  return {
    all: run,
    // The REST API runs one statement per call, so a local-dev batch is sequential, not atomic.
    async batch(stmts: Stmt[]) {
      for (const s of stmts) await run(s);
    },
  };
}

export function getDb(): Db | null {
  const binding = nativeBinding();
  if (binding) return bindingDb(binding);

  const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID } = process.env;
  if (CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_API_TOKEN && CLOUDFLARE_D1_DATABASE_ID) {
    return restDb(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID);
  }

  return null;
}
