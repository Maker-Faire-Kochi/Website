#!/usr/bin/env node
// One-shot copy of Supabase's public.interest_responses into D1 (server/database/migrations/0002).
//
//   npm run migrate:supabase                      # read Supabase, write and print a private export path
//   npm run migrate:supabase -- --apply           # ...and run it on the LOCAL D1, then verify the source IDs
//   npm run migrate:supabase -- --apply --remote  # ...on the REMOTE D1 (wrangler must be logged in)
//   npm run migrate:supabase -- --reconcile --remote  # compare IDs and statuses without writing
//   npm run migrate:supabase -- --from-json rows.json --apply   # test: rows from a JSON array file
//
// Reads NUXT_PUBLIC_SUPABASE_URL and NUXT_SUPABASE_SERVICE_ROLE_KEY (the npm script loads .env).
// INSERT OR IGNORE keeps the Supabase ids, so a re-run never duplicates a row.
// Print counts and the export path only, since the rows contain personal data.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const DB = 'makerfaire-kochi'
const PAGE = 1000
const COLUMNS = [
  'id', 'created_at', 'name', 'email', 'phone', 'location', 'self_describe', 'self_describe_other',
  'participation', 'make_possible', 'contribute_text', 'has_project', 'project_description',
  'project_categories', 'volunteer_areas', 'volunteer_time', 'in_organization', 'org_name',
  'org_collaborate', 'heard_from', 'heard_from_other', 'anything_else', 'status',
]
// Same caps as MAX_LEN (shared/interest/validate.ts) and the CHECKs in 0002. Supabase added its
// caps NOT VALID, so an older row could exceed one; D1 would then IGNORE it (reported below).
const CAPS = {
  name: 120, email: 254, phone: 32, self_describe_other: 200, org_name: 200, heard_from_other: 200,
  make_possible: 4000, contribute_text: 4000, project_description: 4000, anything_else: 4000,
}

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const reconcile = args.includes('--reconcile')
const target = args.includes('--remote') ? '--remote' : '--local'
const jsonAt = args.indexOf('--from-json')
const fromJson = jsonAt >= 0 ? args[jsonAt + 1] : null
if (jsonAt >= 0 && !fromJson) fail('--from-json needs a file')
if (apply && reconcile) fail('--reconcile cannot be combined with --apply')

function fail(msg) {
  console.error(`migrate-supabase-to-d1: ${msg}`)
  process.exit(1)
}

async function fetchSupabase() {
  const url = (process.env.NUXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '')
  const key = process.env.NUXT_SUPABASE_SERVICE_ROLE_KEY || ''
  if (!url || !key) fail('NUXT_PUBLIC_SUPABASE_URL and NUXT_SUPABASE_SERVICE_ROLE_KEY must be set (.env)')
  const select = reconcile ? 'id,status' : '*'
  const rows = []
  for (let from = 0; ; from += PAGE) {
    // id breaks created_at ties for deterministic pagination.
    const res = await fetch(`${url}/rest/v1/interest_responses?select=${select}&order=created_at.asc,id.asc`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Range-Unit': 'items',
        Range: `${from}-${from + PAGE - 1}`,
      },
    }).catch(() => fail('could not connect to Supabase'))
    if (!res.ok && res.status !== 416) fail(`Supabase answered ${res.status} on rows ${from}-${from + PAGE - 1}`)
    const page = res.status === 416 ? [] : await res.json()
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

/** A SQL literal: NULL, 0/1, a number, or a single-quoted string with quotes doubled. */
function lit(v) {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'boolean') return v ? '1' : '0'
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  const s = Array.isArray(v) ? JSON.stringify(v) : String(v)
  return `'${s.replace(/'/g, "''")}'`
}

function toRow(r) {
  // Supabase gives "2026-09-24T12:00:00.123456+00:00"; D1 rows are "...00.123Z", so text order holds.
  const created = new Date(r.created_at)
  if (Number.isNaN(created.getTime())) fail('a row has an unreadable created_at')
  return { ...r, created_at: created.toISOString() }
}

function d1Rows(sql) {
  try {
    const out = execFileSync('npx', ['wrangler', 'd1', 'execute', DB, target, '--json', '--command', sql],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const [result] = JSON.parse(out)
    if (result.success && Array.isArray(result.results)) return result.results
  } catch { /* Keep query output and row data out of logs. */ }
  fail('could not verify rows in D1')
}

let source
try {
  source = fromJson ? JSON.parse(readFileSync(fromJson, 'utf8')) : await fetchSupabase()
} catch {
  fail('could not read the source rows')
}
if (!Array.isArray(source)) fail('expected an array of rows')
if (source.some((r) => !r || typeof r.id !== 'string')) fail('a row has no id')
if (new Set(source.map((r) => r.id)).size !== source.length) fail('duplicate ids in the source')

if (reconcile) {
  if (source.some((r) => typeof r.status !== 'string')) fail('a source row has no status')
  const d1 = new Map(d1Rows('SELECT id, status FROM interest_responses').map(({ id, status }) => [id, status]))
  let missing = 0
  let mismatches = 0
  for (const { id, status } of source) {
    if (!d1.has(id)) missing++
    else if (d1.get(id) !== status) mismatches++
  }
  const d1Only = d1.size - (source.length - missing)
  console.log(`D1 (${target.slice(2)}): ${source.length} source row(s), ${missing} missing, ${mismatches} status mismatch(es), ${d1Only} D1-only row(s).`)
  process.exit(missing || mismatches ? 1 : 0)
}

const rows = source.map(toRow)

const overCap = {}
for (const r of rows) {
  for (const [col, max] of Object.entries(CAPS)) {
    if (typeof r[col] === 'string' && r[col].length > max) overCap[col] = (overCap[col] || 0) + 1
  }
}

const sql = rows.map((r) =>
  `INSERT OR IGNORE INTO interest_responses (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map((c) => lit(r[c])).join(', ')});`,
).join('\n')
const out = join(mkdtempSync(join(tmpdir(), 'interest-import-')), 'interest-import.sql')
writeFileSync(out, sql ? `${sql}\n` : '', { flag: 'wx', mode: 0o600 })

console.log(`${rows.length} row(s) read from ${fromJson ? 'JSON' : 'Supabase'}; wrote ${out}`)
for (const [col, n] of Object.entries(overCap)) console.warn(`warning: ${n} row(s) exceed the ${col} cap and will be skipped by D1`)

if (!apply) {
  console.log(`Not applied. Re-run with --apply (${target} by default; add --remote for production).`)
  process.exit(0)
}
if (!rows.length) {
  console.log('Nothing to import.')
  process.exit(0)
}

const [{ n: before }] = d1Rows('SELECT count(*) AS n FROM interest_responses')
try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', DB, target, '--yes', '--file', out], { stdio: ['ignore', 'ignore', 'ignore'] })
} catch {
  fail('could not apply the import to D1')
}
const ids = new Set(d1Rows('SELECT id FROM interest_responses').map(({ id }) => id))
const missing = rows.filter(({ id }) => !ids.has(id)).length
console.log(`D1 (${target.slice(2)}): ${before} row(s) before, ${ids.size} after; source has ${rows.length}`)
if (missing) fail(`${missing} source row(s) missing from D1 (see any warning above)`)
console.log('All source IDs are present.')
