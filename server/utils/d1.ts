import type { H3Event } from 'h3'

/** The slice of Cloudflare's D1 API the server uses (no workers-types dependency). */
export interface D1Statement {
  bind(...values: unknown[]): D1Statement
  run(): Promise<{ meta: { changes: number } }>
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
}
export interface D1Database {
  prepare(sql: string): D1Statement
  batch(statements: D1Statement[]): Promise<{ meta: { changes: number } }[]>
}

/**
 * The `DB` binding (wrangler.jsonc). In `npm run dev` Nitro's cloudflare-dev
 * preset provides a local D1 under .wrangler/state; plain `node .output` has none.
 */
export function useD1(event: H3Event): D1Database {
  const db = (event.context.cloudflare?.env as { DB?: D1Database } | undefined)?.DB
  if (!db) throw createError({ statusCode: 500, statusMessage: 'Database not configured' })
  return db
}

/** Insert a row object as-is; booleans become 0/1 for SQLite. */
export function insertRow(db: D1Database, table: string, row: Record<string, unknown>, onConflict = '') {
  const cols = Object.keys(row)
  const values = cols.map((c) => (typeof row[c] === 'boolean' ? (row[c] ? 1 : 0) : row[c]))
  return db
    .prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ${onConflict}`)
    .bind(...values)
    .run()
}
