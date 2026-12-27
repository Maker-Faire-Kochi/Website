#!/usr/bin/env node
// Bring this computer's database up to date with the challenge weeks the live site has opened, whichever they are.
//   npm run sync:challenges
// Reads only the public feeds of makerfaire.in, so a sealed week stays sealed, and writes only the LOCAL D1 (.wrangler/).
// Run it once on a new checkout, and again after a new week opens. Local edits to an opened week are replaced.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const DB = 'makerfaire-kochi', SITE = 'https://makerfaire.in'
const get = async (p) => { const r = await fetch(SITE + p, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`${p} answered ${r.status}`); return r.json() }
const wrangler = (...args) => execFileSync('npx', ['--no-install', 'wrangler', 'd1', ...args, '--local'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, CI: '1' } })
const q = v => v === null || v === undefined ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`

const [briefs, sprint] = await Promise.all([get('/api/mwm/challenges'), get('/api/mwm/sprint')])
const open = sprint.weeks.filter(w => w.opens && Number.isInteger(w.id) && w.id >= 0 && w.id <= 4)
const sql = [`UPDATE mwm_sprint SET final_deadline = ${q(new Date(sprint.deadline).toISOString())} WHERE id = 1;`, ...open.map((w) => {
  const b = briefs.find(x => x.id === w.id) ?? {}
  return `UPDATE mwm_challenges SET title = ${q(w.title)}, short = ${q(w.short)}, opens_at = ${q(new Date(w.opens).toISOString())}, summary = ${q(b.summary ?? '')}, `
    + `must_have = ${q(JSON.stringify(b.mustHave ?? []))}, stretch = ${q(JSON.stringify(b.stretch ?? []))}, starting_points = ${q(b.startingPoints ?? '')}, why_here = ${q(b.whyHere ?? '')}, `
    + `build_date = ${q(w.build?.date)}, build_event = ${q(w.build?.event ?? '')}, build_what = ${q(w.build?.what ?? '')} WHERE week = ${w.id};`
})].join('\n')

wrangler('migrations', 'apply', DB)
const dir = mkdtempSync(join(tmpdir(), 'mwm-sync-'))
try { writeFileSync(join(dir, 'weeks.sql'), sql); wrangler('execute', DB, '--file', join(dir, 'weeks.sql')) } finally { rmSync(dir, { recursive: true, force: true }) }
console.log(open.map(w => `Week ${w.id} is open: ${w.title}`).join('\n') + `\n${5 - open.length} still sealed.`)
