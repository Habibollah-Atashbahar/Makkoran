import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { Pool, types, type PoolClient } from "pg";

// bigint -> number (ids and Toman amounts stay far below 2^53)
types.setTypeParser(20, (v) => Number(v));

const globalForDb = globalThis as unknown as { __cgPool?: Pool };

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

function pool(): Pool {
  if (!globalForDb.__cgPool) {
    const p = new Pool({
      connectionString: databaseUrl(),
      max: Number(process.env.DB_POOL_MAX) || 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      statement_timeout: 20_000,
    });
    p.on("error", (e) => console.error("[db] idle client error", e.message));
    attachDatabasePool(p); // closes idle connections before the function is suspended
    globalForDb.__cgPool = p;
  }
  return globalForDb.__cgPool;
}

export type Row = Record<string, unknown>;
export type Db = Pick<PoolClient, "query">;

export async function query<T = Row>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}
export async function one<T = Row>(sql: string, params: unknown[] = [], db?: Db): Promise<T | null> {
  return (await query<T>(sql, params, db))[0] ?? null;
}
export async function exec(sql: string, params: unknown[] = [], db: Db = pool()): Promise<number> {
  return (await db.query(sql, params)).rowCount ?? 0;
}
export async function transaction<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const r = await fn(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

const IDENT = /^[a-z_]+$/;
const cols = (data: Row) => {
  const keys = Object.keys(data);
  if (keys.some((k) => !IDENT.test(k))) throw new Error("bad column");
  return keys;
};

/** INSERT from an object. Keys must already be whitelisted by `cleanPayload`. */
export async function insert<T = Row>(table: string, data: Row, db?: Db): Promise<T> {
  const k = cols(data);
  return (await one<T>(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`, Object.values(data), db)) as T;
}
/** UPDATE by primary key from an object. */
export async function update<T = Row>(table: string, id: unknown, data: Row, db?: Db): Promise<T | null> {
  const k = cols(data);
  if (!k.length) return one<T>(`SELECT * FROM ${table} WHERE id = $1`, [id], db);
  return one<T>(`UPDATE ${table} SET ${k.map((c, i) => `${c} = $${i + 2}`).join(", ")} WHERE id = $1 RETURNING *`, [id, ...Object.values(data)], db);
}
