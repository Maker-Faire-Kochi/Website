import { throws } from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mock } from 'node:test'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual, parseEnv } from 'node:util'
import * as h3 from 'h3'
import type { D1Database, D1Statement } from '../server/utils/d1'
import { KERALA_DISTRICTS } from '../shared/mwm/places'
import type { ownPassport, publicPassport } from '../shared/mwm/publish'
import type { rewardsFor } from '../shared/mwm/rewards'
import { DEFAULT_SPRINT, HARDWARE_CHECKLIST, istInstant, istLocal, REGISTRATION_OPENS, REVIEW_HOURS, SEALED, toSprint, weekIsOpen, type SprintInfo, type Week, type WeekId } from '../shared/mwm/schedule'
import type { AdminSchedule } from '../shared/mwm/challenge'
import type { EntryCreateInput, EntryMemberRow, EntryRow, HardwareCheck, MwmAdminData, MwmChallenge, MwmInvitation, OwnParticipant, ParticipantInput } from '../shared/mwm/types'
import { HANDLE_RE } from '../shared/mwm/validate'

type Route = readonly [path: string, body?: object]
type Revision = { ok: true, id: string, revision: number, repoCheck?: string }
type Registration = { ok: true, participant: OwnParticipant }
type Me = { enabled: boolean, signedIn?: boolean, registered?: boolean, disqualified?: boolean, participant?: OwnParticipant,
  entries?: Pick<EntryRow, 'id' | 'summary'>[], invites?: MwmInvitation[], passport?: ReturnType<typeof ownPassport>,
  rewards?: ReturnType<typeof rewardsFor>, hasPhoto?: boolean, photoUrl?: string | null }
type Counts = { district: string, participants: number, entries: number }
type Passport = NonNullable<ReturnType<typeof publicPassport>>
const run = randomBytes(8).toString('hex')
const prefix = `mwm-api-${run}-`
const root = fileURLToPath(new URL('..', import.meta.url))
const district = 'Ernakulam'
const me: Route = ['/api/mwm/me']
const register = '/api/mwm/register'
const profile = '/api/mwm/profile'
const consent = '/api/mwm/consent'
const uploadUrl = '/api/mwm/upload-url'
const photo = '/api/mwm/photo'
const create = '/api/mwm/entry'
const entry = (id: string) => `${create}/${id}`
const invite = (id: string) => `/api/mwm/invite/${id}`
const passport = (handle: string): Route => [`/api/mwm/passport/${handle}`]
const writes = [[register, {}], [create, {}], [entry('test'), {}], [invite('test'), {}],
  [profile, {}], [consent, {}], [uploadUrl, {}], [photo, {}]] as const satisfies Route[]
const admin = [
  ['/api/admin/mwm/data'], ['/api/admin/mwm/export?kind=entries'], ['/api/admin/mwm/video?id=test'],
  ['/api/admin/mwm/decide', {}], ['/api/admin/mwm/finding/test/supersede', {}],
  ['/api/admin/mwm/photo?participant=test'], ['/api/admin/mwm/photo/remove', {}],
  ['/api/admin/mwm/challenges'], ['/api/admin/mwm/challenges', {}], ['/api/admin/mwm/challenges/deadline', {}],
] as const satisfies Route[]
/** This repository is public: Weeks 2-4 here are made up, times included. Never put the real ones in a test. */
const DEADLINE = DEFAULT_SPRINT.deadline
const FIXTURES = [
  { id: 2, title: 'Test week two', short: 'Fixture two', reveal: '2026-12-24T09:20', build: { date: '2026-12-29', event: 'Event of week two', what: 'Details of week two' } },
  { id: 3, title: 'Test week three', short: 'Fixture three', reveal: '2027-01-07T18:30', build: { date: '2027-01-10', event: 'Event of week three', what: 'Details of week three' } },
  { id: 4, title: 'Test week four', short: 'Fixture four', reveal: '2027-01-18T07:45', build: { date: '2027-01-19', event: 'Event of week four', what: 'Details of week four' } },
] as const
const WEEKS = [...DEFAULT_SPRINT.weeks.slice(0, 2), ...toSprint({
  deadline: DEADLINE.toISOString(), weeks: FIXTURES.map(({ reveal, ...week }) => ({ ...week, opens: istInstant(reveal).toISOString() })),
}).weeks] as (Week & { opens: Date })[]
const brief = (week: number) => `SECRET-WEEK-${week}`
/** Everything that would give a sealed week away, in each spelling a response could use. */
function marks({ id, title, short, slug, build, opens }: Week & { opens: Date }) {
  const days = (day: Date) => (['short', 'long'] as const).flatMap(month => ['en-GB', 'en-US'].map(locale =>
    new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Kolkata', day: 'numeric', month }).format(day)))
  return [title, short, slug, brief(id), build!.event, build!.what, build!.date, ...days(istInstant(`${build!.date}T00:00`)),
    opens.toISOString().slice(0, 16), istLocal(opens), istLocal(opens).slice(0, 10), ...days(opens), String(+opens), String(+opens / 1000)]
}
const clerkIds: string[] = []
let base: string
let cleanD1 = false
let failed = 0
class CheckError extends Error {}
function requireThat(value: unknown, message: string): asserts value {
  if (!value) throw new CheckError(message)
}

async function check<T>(name: string, fn: () => T | Promise<T>): Promise<T | undefined> {
  try {
    const result = await fn()
    console.log(`PASS: ${name}`)
    return result
  } catch (error) {
    failed++
    console.error(`FAIL: ${name} (${error instanceof CheckError ? error.message : 'unexpected error'})`)
  }
}

function sameKeys(value: object, keys: string[]) {
  requireThat(isDeepStrictEqual(Object.keys(value).sort(), keys.sort()), 'unexpected response fields')
}
async function clerk(path: string, body?: object): Promise<Response> {
  const response = await fetch(`https://api.clerk.com/v1${path}`, {
    method: body === undefined ? 'DELETE' : 'POST',
    headers: { Authorization: `Bearer ${process.env.NUXT_CLERK_SECRET_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(20_000),
  }).catch(() => { throw new CheckError('Clerk request failed') })
  requireThat(response.ok || (body === undefined && response.status === 404), `Clerk returned HTTP ${response.status}`)
  return response
}

async function clerkField(path: string, body: object, field: 'id' | 'jwt') {
  const data = await (await clerk(path, body)).json() as Partial<Record<'id' | 'jwt', string>>
  requireThat(typeof data[field] === 'string' && data[field], `Clerk response is missing ${field}`)
  return data[field]
}

// Tokens come from Clerk's Frontend API, as in a browser, so they carry azp = base.
const devBrowsers = new Map<string, string>()
function frontendApi(): string {
  const pk = process.env.NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY || ''
  requireThat(pk.startsWith('pk_test_'), 'configure NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY with a Clerk development key')
  return `https://${Buffer.from(pk.slice(8), 'base64').toString().replace(/\$/, '')}`
}

async function fapi<T>(path: string, dbJwt: string, body?: URLSearchParams): Promise<T> {
  const sep = path.includes('?') ? '&' : '?'
  const response = await fetch(`${frontendApi()}/v1${path}${dbJwt ? `${sep}__clerk_db_jwt=${dbJwt}` : ''}`, {
    method: 'POST', headers: { Origin: base, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body, redirect: 'error', signal: AbortSignal.timeout(20_000),
  }).catch(() => { throw new CheckError('Clerk Frontend API request failed') })
  requireThat(response.ok, `Clerk Frontend API returned HTTP ${response.status}`)
  return response.json() as Promise<T>
}

/** Signs the user in with a one-time ticket; returns the session id. */
async function signIn(userId: string): Promise<string> {
  const dbJwt = (await fapi<{ token?: string }>('/dev_browser', '')).token || ''
  requireThat(dbJwt, 'Clerk dev browser token missing')
  const ticket = await (await clerk('/sign_in_tokens', { user_id: userId, expires_in_seconds: 300 })).json() as { token?: string }
  const res = await fapi<{ client?: { sessions?: { id: string }[] } }>('/client/sign_ins', dbJwt,
    new URLSearchParams({ strategy: 'ticket', ticket: ticket.token || '' }))
  const session = res.client?.sessions?.[0]?.id
  requireThat(session, 'ticket sign-in did not create a session')
  devBrowsers.set(session, dbJwt)
  return session
}

async function freshToken(session: string): Promise<string> {
  const { jwt } = await fapi<{ jwt?: string }>(`/client/sessions/${encodeURIComponent(session)}/tokens`, devBrowsers.get(session) || '')
  requireThat(jwt, 'Clerk did not mint a session token')
  return jwt
}
type RequestOptions = { session?: string, origin?: string | null, status?: number, message?: string }
async function api<T = unknown>([path, body]: Route, options: RequestOptions = {}) {
  const { session, origin = base, status = 200, message } = options
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
    if (origin !== null) headers.set('Origin', origin)
  }
  if (session) headers.set('Authorization', `Bearer ${await freshToken(session)}`)
  const response = await fetch(new URL(path, base), {
    method: body === undefined ? 'GET' : 'POST', body: JSON.stringify(body), headers,
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25_000),
  }).catch(() => { throw new CheckError('dev server request failed') })
  requireThat(response.status === status, `expected HTTP ${status}, got ${response.status}`)
  const data = await response.json().catch(() => { throw new CheckError('expected a JSON response') }) as T
  if (message) requireThat((data as { statusMessage?: string }).statusMessage === message, `expected "${message}"`)
  return { data, headers: response.headers }
}

function d1(command: string, json = false): string {
  const args = ['wrangler', 'd1', 'execute', 'makerfaire-kochi', '--local', '--config', 'wrangler.jsonc', '--command', command]
  try {
    return execFileSync('npx', json ? [...args, '--json'] : args, {
      cwd: root, timeout: 30_000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      encoding: 'utf8', stdio: json ? ['ignore', 'pipe', 'ignore'] : 'ignore',
    }) ?? ''
  } catch {
    throw new CheckError('local D1 command failed. Check the Wrangler dev database and migrations')
  }
}
function dbNumber(sql: string, column = 'count') {
  const [result] = JSON.parse(d1(sql, true)) as { success: boolean, results: Record<string, number>[] }[]
  const number = result?.results[0]?.[column]
  requireThat(result?.success && typeof number === 'number', 'expected a numeric local D1 result')
  return number
}
const quote = (value: string) => `'${value.replaceAll("'", "''")}'`
const emailScope = `email LIKE ${quote(prefix + '%')}`
const participantIds = `SELECT id FROM mwm_participants WHERE ${emailScope}`
const entryIds = `SELECT id FROM mwm_entries WHERE lead_id IN (${participantIds})`
const adminScope = () => clerkIds.length
  ? `(${emailScope} OR clerk_user_id IN (${clerkIds.map(quote).join(', ')}))` : emailScope
const cleanupTargets = [
  ['mwm_upload_intents', `participant_id IN (${participantIds}) OR entry_id IN (${entryIds})`],
  ['mwm_findings', `participant_id IN (${participantIds}) OR entry_id IN (${entryIds})`],
  ['mwm_review_log', `entry_id IN (${entryIds})`],
  ['mwm_entry_members', `participant_id IN (${participantIds}) OR entry_id IN (${entryIds})`],
  ['mwm_entries', `id IN (${entryIds})`],
  ['mwm_participants', emailScope],
] as const
function cleanupLocalD1() {
  const targets = [...cleanupTargets, ['admin_users', adminScope()] as const]
  // Accepted rosters are locked. Reopen the fixture entries, then delete their
  // review logs (including the reopen), roster and other children before parents.
  d1(`
    UPDATE mwm_entries SET status='requires_action', revision=revision+1
      WHERE status='accepted' AND id IN (${entryIds});
    ${targets.map(([table, where]) => `DELETE FROM ${table} WHERE ${where};`).join('\n')}
  `)
  const counts = targets.map(([table, where]) => `(SELECT count(*) FROM ${table} WHERE ${where})`)
  requireThat(dbNumber(`SELECT ${counts.join(' + ')} AS count`) === 0, 'local D1 fixture rows remain')
}

const registration = (label: string, consent = true): ParticipantInput => ({
  name: `API test ${label}`, city: 'Kochi', district, buildathon: 'online', under18: false,
  designation: 'student', organisation: 'Test College', phone: '+91 1234567890',
  public_listing_consent: consent, feature_consent: false,
})
const consents = (listing: boolean, feature = false) => ({ public_listing_consent: listing, feature_consent: feature })
const submission = (week: WeekId, invite_handles: string[] = []): EntryCreateInput => ({
  week, invite_handles, team_name: 'API test team', project_title: 'API test project',
  summary: 'Synthetic project for the API smoke test.', repo_url: 'https://github.com/example/test-build', build_type: 'software',
  video_url: 'https://youtu.be/example', bom_cost_inr: 0, ai_used: false, checklist: ['header'], feature_consent: false, public_listing_consent: true,
})

async function makeEntry(session: string, week: WeekId, handles: string[] = []) {
  const { data } = await api<Revision & { onTime: boolean }>([create, submission(week, handles)], { session })
  requireThat(data.ok && typeof data.id === 'string' && data.id && data.revision === 0 &&
    typeof data.onTime === 'boolean', 'unexpected entry creation response')
  return data
}

function review(id: string, revision: number, status: 'accepted' | 'rejected') {
  return `UPDATE mwm_entries SET status=${quote(status)}, reject_reason=${status === 'rejected' ? "'spam'" : 'NULL'},
    reviewed_by='test', reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), revision=revision+1
    WHERE id=${quote(id)} AND revision=${revision}`
}

async function districtCounts() {
  const { data } = await api<{ districts: Counts[] }>(['/api/mwm/map'])
  sameKeys(data, ['districts'])
  requireThat(data.districts?.length === KERALA_DISTRICTS.length, 'unexpected number of map districts')
  for (const row of data.districts) {
    sameKeys(row, ['district', 'participants', 'entries'])
    requireThat(KERALA_DISTRICTS.some((name) => name === row.district) &&
      Number.isSafeInteger(row.participants) && Number.isSafeInteger(row.entries), 'invalid district or counts')
  }
  const counts = data.districts.find((row) => row.district === district)
  requireThat(counts, 'fixture district missing from map')
  return counts
}

async function validation(route: Route, session: string, error: string) {
  const { data } = await api<{ data?: { errors?: string[] } }>(route, { session, status: 400, message: 'Validation failed' })
  requireThat(data.data?.errors?.includes(error), `expected validation error "${error}"`)
}

// Exercise the actual handlers and migration triggers at fixed times without a Clerk account.
async function checkReviewRoutes() {
  using sqlite = new DatabaseSync(':memory:')
  const ownerEmail = 'owner@example.com'
  let github: 'public' | 'private' | 'missing-repo' | 'missing-readme' | 'limited' | 'offline' = 'public'
  let afterReadme = () => {}
  const githubCalls: string[] = []
  const proofObjects = new Map<string, HeadersInit>()
  // Only the in-process review fixture calls the GitHub check. The external
  // smoke suite uses local D1 to seed accepted entries.
  const githubFetch = mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.startsWith('https://fixture.r2.cloudflarestorage.com/')) {
      const headers = proofObjects.get(new URL(url).pathname)
      return new Response(null, headers ? { headers } : { status: 404 })
    }
    const repoUrl = 'https://api.github.com/repos/example/test-build'
    if (url !== repoUrl && url !== `${repoUrl}/readme`) {
      throw new Error('Unexpected upstream request in the review tests')
    }
    githubCalls.push(url)
    if (github === 'offline') throw new TypeError('Network unavailable')
    if (github === 'limited') return new Response(null, { status: 429 })
    if (github === 'missing-repo' || (github === 'missing-readme' && url.endsWith('/readme'))) return new Response(null, { status: 404 })
    if (url.endsWith('/readme')) afterReadme()
    return Response.json({ private: github === 'private' })
  })
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier !== '@clerk/nuxt/server') return next(specifier, context)
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(`
        export const clerkClient = () => ({
          authenticateRequest(request) {
            const userId = request.headers.get('authorization')
            return { isAuthenticated: !!userId, toAuth: () => ({ userId }) }
          },
          users: { getUser: async (id) => ({
            emailAddresses: [{ emailAddress: id + '@example.com', verification: { status: 'verified' } }],
          }) },
        })
      `) }
    },
  })
  const prepare = (sql: string, args: SQLInputValue[] = []): D1Statement => ({
    bind: (...values) => prepare(sql, values as SQLInputValue[]),
    async run() { return { meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } } },
    async first<T>() { return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null },
    async all<T>() { return { results: sqlite.prepare(sql).all(...args) as T[] } },
  })
  let beforePrepare: (sql: string) => void = () => {}
  const db: D1Database = {
    prepare(sql) { beforePrepare(sql); return prepare(sql) },
    async batch(statements) {
      sqlite.exec('BEGIN')
      try {
        const results = []
        for (const statement of statements) results.push(await statement.run())
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
  try {
    const migrate = (name: string) => sqlite.exec(readFileSync(new URL(`../server/database/migrations/${name}.sql`, import.meta.url), 'utf8'))
    for (const name of ['0001_make_with_makey', '0002_interest_responses', '0003_admin_users', '0004_mwm_accounts', '0005_admin_bootstrap']) migrate(name)
    sqlite.exec(`INSERT INTO mwm_participants (id, clerk_user_id, email, name, handle, passport_number, city, district,
      buildathon, under18, guardian_consent, public_listing_consent, feature_consent)
      VALUES ('existing', 'existing', 'existing@example.com', 'Existing', 'existing', 'MWM-27-AAAAA',
        'Kochi', 'Ernakulam', 'online', 0, 0, 1, 0)`)
    migrate('0006_mwm_map_count_consent')
    await check('Migration 0006 defaults existing rows to no map opt-in and enforces binary consent', () => {
      const row = sqlite.prepare('SELECT public_listing_consent, map_count_consent FROM mwm_participants').get()
      requireThat(row?.public_listing_consent === 1 && row.map_count_consent === 0, 'migration changed prior consent')
      throws(() => sqlite.exec('UPDATE mwm_participants SET map_count_consent = 2'), /CHECK constraint failed/)
    })
    sqlite.exec(`INSERT INTO mwm_entries
      (id, lead_id, week, team_name, project_title, summary, repo_url, bom_cost_inr, ai_used, feature_consent, public_listing_consent, checklist, on_time)
      VALUES ('legacy', 'existing', 1, 'Old team', 'Old build', 'Submitted before migration 0007', 'https://example.com/project', 0, 0, 0, 1, '[]', 0);
      INSERT INTO mwm_entry_members (entry_id, week, participant_id, role, state) VALUES ('legacy', 1, 'existing', 'lead', 'confirmed');`)
    migrate('0007_mwm_profiles_and_build_types')
    await check('Migration 0007 preserves old registrations and leaves old entries unclassified', () => {
      const maker = sqlite.prepare('SELECT designation, designation_other, organisation, phone FROM mwm_participants').get()
      const build = sqlite.prepare('SELECT repo_url, build_type FROM mwm_entries').get()
      requireThat(maker?.designation === 'other' && maker.designation_other === null && maker.organisation === null && maker.phone === null
        && build?.repo_url === 'https://example.com/project' && build.build_type === null, 'unexpected migration defaults')
      throws(() => sqlite.exec("UPDATE mwm_participants SET designation = 'unknown'"), /CHECK constraint failed/)
      throws(() => sqlite.exec("UPDATE mwm_entries SET build_type = 'unknown'"), /CHECK constraint failed/)
    })
    const addMember = sqlite.prepare(`INSERT INTO mwm_entry_members (entry_id, week, participant_id, role, state)
      VALUES ('legacy', 1, ?, 'member', 'invited')`)
    const seedMember = sqlite.prepare(`INSERT INTO mwm_participants (id, clerk_user_id, email, name, handle,
      passport_number, city, district, buildathon, under18, guardian_consent, public_listing_consent, feature_consent)
      VALUES (?, ?, ?, 'Legacy teammate', ?, ?, 'Kochi', 'Ernakulam', 'online', 0, 0, 0, 0)`)
    for (const suffix of ['B', 'C', 'D']) {
      const id = 'roster-' + suffix.toLowerCase()
      seedMember.run(id, id, id + '@example.com', id, 'MWM-27-AAAA' + suffix)
      if (suffix !== 'D') addMember.run(id)
    }
    migrate('0008_mwm_duos')
    await check('Migration 0008 preserves existing invitations and caps new roster places at two', () => {
      const change = sqlite.prepare("UPDATE mwm_entry_members SET state = ? WHERE entry_id = 'legacy' AND participant_id = ?")
      const states = () => sqlite.prepare("SELECT state FROM mwm_entry_members WHERE entry_id = 'legacy' ORDER BY participant_id").all()
      requireThat(states().map(row => row.state).join(',') === 'confirmed,invited,invited', 'migration changed existing roster')
      change.run('confirmed', 'roster-b')
      throws(() => addMember.run('roster-d'), /at most two members/)
      change.run('revoked', 'roster-c')
      throws(() => change.run('invited', 'roster-c'), /at most two members/)
    })
    sqlite.exec("DELETE FROM mwm_entry_members WHERE participant_id LIKE 'roster-%'; DELETE FROM mwm_participants WHERE id LIKE 'roster-%'")
    migrate('0010_mwm_photos')
    await check('Migration 0010 adds an empty, prefix-checked passport photo', () => {
      const row = sqlite.prepare("SELECT photo_key, photo_updated_at FROM mwm_participants WHERE id = 'existing'").get()
      requireThat(row && row.photo_key === null && row.photo_updated_at === null, 'existing rows gained a photo')
      throws(() => sqlite.exec("UPDATE mwm_participants SET photo_key = 'proof/w1/x.webp' WHERE id = 'existing'"), /CHECK constraint failed/)
    })
    migrate('0011_mwm_challenges')
    await check('Migration 0011 seeds only what was announced: Weeks 2-4 have no name, date, brief or build day', () => {
      const rows = sqlite.prepare('SELECT * FROM mwm_challenges ORDER BY week').all()
      requireThat(isDeepStrictEqual(rows.map(row => [row.week, row.title, row.short, row.opens_at, row.build_date, row.build_event, row.build_what]),
        DEFAULT_SPRINT.weeks.map(({ id, title, short, opens, build }) =>
          [id, title, short, opens?.toISOString() ?? null, build?.date ?? null, build?.event ?? '', build?.what ?? ''])), 'seed differs from the schedule')
      requireThat(rows.slice(0, 2).every(row => row.summary && row.starting_points && row.why_here), 'a released brief is missing')
      requireThat(rows.slice(2).every(row => row.title === SEALED && row.opens_at === null && !row.summary && row.must_have === '[]'
        && row.stretch === '[]' && !row.starting_points && !row.why_here), 'an unreleased week is in the migration')
      requireThat(sqlite.prepare('SELECT final_deadline FROM mwm_sprint').get()?.final_deadline === DEADLINE.toISOString(), 'wrong deadline')
      for (const opens of ['2027-01-08', '2027-01-08T10:00:00Z']) {
        throws(() => sqlite.exec(`UPDATE mwm_challenges SET opens_at = '${opens}' WHERE week = 3`), /CHECK constraint failed/)
      }
    })
    const privateSeed = `${root}server/database/private/mwm_briefs.sql`
    if (existsSync(privateSeed)) await check('The private seed fills Weeks 2-4 in order, once, and never over an admin edit', () => {
      const rows = () => sqlite.prepare('SELECT * FROM mwm_challenges ORDER BY week').all()
      const seed = readFileSync(privateSeed, 'utf8')
      sqlite.exec("BEGIN; UPDATE mwm_challenges SET title = 'Edited', revision = 1 WHERE week = 3")
      try {
        sqlite.exec(seed)
        requireThat(rows()[3]!.title === 'Edited' && rows()[3]!.opens_at === null, 'the seed overwrote an edit')
        sqlite.exec("UPDATE mwm_challenges SET revision = 0 WHERE week = 3")
        sqlite.exec(seed)
        const filled = rows()
        requireThat(filled.slice(2).every(row => row.title !== SEALED && row.summary && row.build_date && row.revision === 1), 'a week is not filled')
        requireThat(filled.every((row, i) => !i || String(row.opens_at) > String(filled[i - 1]!.opens_at))
          && String(filled[4]!.opens_at) < DEADLINE.toISOString(), 'reveal times are out of order')
        sqlite.exec(seed)
        requireThat(isDeepStrictEqual(rows(), filled), 'a second run changed something')
      } finally { sqlite.exec('ROLLBACK') }
    })
    else console.log('SKIP: no private seed here')
    for (const { id, title, short, opens, build } of WEEKS.slice(2)) {
      const text = brief(id)
      sqlite.prepare(`UPDATE mwm_challenges SET title = ?, short = ?, opens_at = ?, summary = ?, must_have = ?, stretch = ?,
        starting_points = ?, why_here = ?, build_date = ?, build_event = ?, build_what = ? WHERE week = ?`)
        .run(title, short, opens.toISOString(), text, JSON.stringify([text]), JSON.stringify([text]), text, text, build!.date, build!.event, build!.what, id)
    }
    const siteUrl = 'http://review.test'
    Object.assign(globalThis, h3, {
      useRuntimeConfig: () => ({
        adminOwnerEmail: ownerEmail, clerk: { secretKey: 'test' }, githubToken: '',
        r2AccountId: 'fixture', r2AccessKeyId: 'test', r2SecretAccessKey: 'test', r2Bucket: 'proofs',
        public: { siteUrl, clerk: { publishableKey: 'test' }, mwm: { accounts: true, uploads: true } },
      }),
    },
    await import('../server/utils/adminOwner'), await import('../server/utils/clerkAuth'),
    await import('../server/utils/d1'), await import('../server/utils/mwmAccount'), await import('../server/utils/mwmEntry'),
    await import('../server/utils/readJsonBody'), await import('../server/utils/rateLimit'), await import('../server/utils/edgeLimit'),
    await import('../server/utils/mwmSprint'))
    const { forgetMwmSprint } = await import('../server/utils/mwmSprint')
    const organizers = '/api/admin/organizers'
    const decide = '/api/admin/mwm/decide'
    const map = '/api/mwm/map'
    const csp = '/api/csp-report'
    const challenges = '/api/mwm/challenges'
    const publicSprint = '/api/mwm/sprint'
    const freshSprint = `${publicSprint}?fresh=1`
    const adminChallenges = '/api/admin/mwm/challenges'
    const adminDeadline = '/api/admin/mwm/challenges/deadline'
    const adminData = '/api/admin/mwm/data'
    const adminExport = '/api/admin/mwm/export?kind=entries'
    const adminVideo = '/api/admin/mwm/video'
    const router = h3.createRouter()
      .get(organizers, (await import('../server/api/admin/organizers/index.get')).default)
      .post(`${organizers}/decide`, (await import('../server/api/admin/organizers/decide.post')).default)
      .get(adminData, (await import('../server/api/admin/mwm/data.get')).default)
      .get('/api/admin/mwm/export', (await import('../server/api/admin/mwm/export.get')).default)
      .get(adminVideo, (await import('../server/api/admin/mwm/video.get')).default)
      .post(decide, (await import('../server/api/admin/mwm/decide.post')).default)
      .post(register, (await import('../server/api/mwm/register.post')).default)
      .post(profile, (await import('../server/api/mwm/profile.post')).default)
      .post(create, (await import('../server/api/mwm/entry.post')).default)
      .post(uploadUrl, (await import('../server/api/mwm/upload-url.post')).default)
      .get(`${create}/:id`, (await import('../server/api/mwm/entry/[id].get')).default)
      .post(`${create}/:id`, (await import('../server/api/mwm/entry/[id].post')).default)
      .post('/api/mwm/invite/:entryId', (await import('../server/api/mwm/invite/[entryId].post')).default)
      .get(challenges, (await import('../server/api/mwm/challenges.get')).default)
      .get(`${challenges}/:week`, (await import('../server/api/mwm/challenges/[week].get')).default)
      .get(publicSprint, (await import('../server/api/mwm/sprint.get')).default)
      .get('/llms.txt', (await import('../server/routes/llms.txt.get')).default)
      .get('/llms-full.txt', (await import('../server/routes/llms-full.txt.get')).default)
      .get(adminChallenges, (await import('../server/api/admin/mwm/challenges/index.get')).default)
      .post(adminChallenges, (await import('../server/api/admin/mwm/challenges/index.post')).default)
      .post(adminDeadline, (await import('../server/api/admin/mwm/challenges/deadline.post')).default)
      .get(me[0], (await import('../server/api/mwm/me.get')).default)
      .post(consent, (await import('../server/api/mwm/consent.post')).default)
      .get(map, (await import('../server/api/mwm/map.get')).default)
      .get('/api/mwm/passport/:handle', (await import('../server/api/mwm/passport/[handle].get')).default)
      .post(csp, (await import('../server/api/csp-report.post')).default)
    // The clock jumps back and forth here, which the in-isolate fallback window cannot follow.
    const MWM_LIMITER = { limit: async () => ({ success: true }) }
    let publicAllowed = true
    const MWM_PUBLIC_LIMITER = { limit: async () => ({ success: publicAllowed }) }
    const app = h3.createApp()
    app.use(h3.defineEventHandler((event) => { event.context.cloudflare = { env: { DB: db, MWM_LIMITER, MWM_PUBLIC_LIMITER } } }))
    app.use(router)
    const handler = h3.toWebHandler(app)
    function rawRequest([path, body]: Route, id = '', headers?: HeadersInit) {
      return handler(new Request(siteUrl + path, {
        method: body === undefined ? 'GET' : 'POST', body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Origin: siteUrl, Authorization: id, ...headers },
      }))
    }
    async function request<T = unknown>(route: Route, id = 'lead', status = 200, message?: string, headers?: HeadersInit) {
      const response = await rawRequest(route, id, headers)
      const [path] = route
      requireThat(response.status === status, `${path}: expected HTTP ${status}, got ${response.status}`)
      const data = await response.json() as T
      if (message) requireThat((data as { statusMessage?: string }).statusMessage === message, `expected "${message}"`)
      return data
    }

    mock.timers.enable({ apis: ['Date'], now: REGISTRATION_OPENS.getTime() - 1 })
    await check('An existing participant completes their own profile once without changing identity or consent', async () => {
      const body = { ...registration('New name', false), handle: 'new-handle', email: 'spoof@example.com', under18: true }
      await request([profile, body], 'existing', 403, 'Origin not allowed', { Origin: 'https://invalid.example' })
      await request([profile, body], 'existing')
      await request([profile, body], 'existing', 409, 'Your profile is already complete')
      const { participant } = await request<Me>(me, 'existing')
      requireThat(participant?.designation === 'student' && participant.organisation === body.organisation && participant.phone === body.phone &&
        participant.name === 'Existing' && participant.handle === 'existing' && participant.email === 'existing@example.com'
        && participant.under18 === 0 && participant.public_listing_consent === 1, 'profile patch changed forbidden fields or lost new data')
      const published = await request<Passport>(passport('existing'), '')
      requireThat(!('phone' in published) && !('organisation' in published) && !('designation' in published), 'profile fields leaked publicly')
      sqlite.exec("UPDATE mwm_participants SET public_listing_consent = 0 WHERE id = 'existing'")
    })
    const lead = await check('Registration uses the server clock and keeps existing accounts available', async () => {
      await request([register, registration('Lead')], 'lead', 400, 'Registration is closed')
      mock.timers.setTime(+REGISTRATION_OPENS)
      await request([register, { ...registration('Lead'), organisation: '' }], 'lead', 400, 'Validation failed')
      const registered = await request<Registration>([register, registration('Lead')])
      mock.timers.setTime(+DEADLINE)
      await request([register, registration('Late')], 'late', 400, 'Registration is closed')
      const repeat = await request<Registration>([register, registration('Repeat')])
      const profile = await request<Me>(me)
      requireThat(isDeepStrictEqual(repeat, registered) && profile.participant?.id === registered.participant.id
        && sqlite.prepare("SELECT count(*) AS n FROM mwm_participants WHERE clerk_user_id != 'existing'").get()?.n === 1,
      'closed registration changed an existing account or created another')
      return registered.participant
    })
    const minor = await check('A minor can grant and withdraw map consent with a private passport', async () => {
      mock.timers.setTime(+DEADLINE - 500)
      const { participant } = await request<Registration>([register, {
        ...registration('Minor'), under18: true, guardian_consent: true, map_count_consent: true,
      }], 'minor')
      const count = async () => (await request<{ districts: Counts[] }>([map])).districts.find((row) => row.district === district)?.participants
      requireThat(participant.public_listing_consent === 0 && participant.map_count_consent === 1 && await count() === 2,
        'map-only consent should count alongside the adult’s listing consent')
      await request(passport(participant.handle), '', 404, 'Not found')
      mock.timers.setTime(+DEADLINE)
      await request([consent, { ...consents(true), map_count_consent: false }], 'minor', 400, 'Public listing is unavailable to under-18s')
      await request([consent, { ...consents(false), map_count_consent: 1 }], 'minor', 400, 'Invalid map count consent')
      await request([consent, consents(false, true)], 'minor')
      requireThat(await count() === 2, 'omitting map consent changed the saved choice')
      await request([consent, { ...consents(false), map_count_consent: false }], 'minor')
      requireThat(await count() === 1, 'withdrawal should remove the minor from the map count')
      await request([consent, { ...consents(false), map_count_consent: true }], 'minor')
      requireThat(await count() === 2, 'passport did not restore the map opt-in')
      await request(passport(participant.handle), '', 404, 'Not found')
      return participant
    })
    await check('Roster edits still work on a legacy entry; content edits require new fields', async () => {
      requireThat(minor, 'fixture registration failed')
      mock.timers.setTime(+DEADLINE - 500)
      const path = entry('legacy')
      await request([path, { revision: 0, invite_handles: [minor.handle] }], 'existing')
      await request([path, { revision: 1, revoke_handles: [minor.handle] }], 'existing')
      await request([path, { revision: 2, project_title: 'A new title' }], 'existing', 400, 'Validation failed')
      await request([path, { revision: 2, repo_url: submission(1).repo_url, video_url: submission(1).video_url, build_type: 'software' }], 'existing')
      const row = sqlite.prepare("SELECT build_type, revision FROM mwm_entries WHERE id = 'legacy'").get()
      requireThat(row?.build_type === 'software' && row.revision === 3, 'legacy content was not upgraded')
    })
    await check('Hardware checklist decisions survive submission and content edits', async () => {
      mock.timers.setTime(+WEEKS.at(-1)!.opens)
      const body = { ...submission(2), build_type: 'both' }
      const checklist: HardwareCheck[] = HARDWARE_CHECKLIST.map(({ id, allowNA }) =>
        allowNA ? { id, state: 'not_applicable', reason: 'No electronics' } : { id, state: 'included' })
      await request([create, body], 'existing', 400, 'Validation failed')
      const created = await request<Revision>([create, { ...body, checklist }], 'existing')
      const path = entry(created.id)
      await request([path, { revision: created.revision, checklist: checklist.slice(0, -1) }], 'existing', 400, 'Validation failed')
      await request([path, { revision: created.revision, project_title: 'Updated hardware build' }], 'existing')
      const row = sqlite.prepare('SELECT build_type, checklist FROM mwm_entries WHERE id = ?').get(created.id)
      requireThat(row?.build_type === 'both' && row.checklist === JSON.stringify(checklist), 'hardware checklist JSON did not persist')
    })
    await check('Acceptance closes pending invites before the roster lock, guarded by revision', async () => {
      requireThat(lead && minor, 'fixture registration failed')
      mock.timers.setTime(+WEEKS.at(-1)!.opens)
      const team = await request<Revision>([create, { ...submission(4, [minor.handle]), public_listing_consent: false }])
      const review = { id: team.id, decision: 'accepted' }
      const accept = { ...review, revision: team.revision }
      const invites = async () => (await request<Me>(me, 'minor')).invites
      await request([decide, { ...review, revision: team.revision + 1 }], 'owner', 409, 'The entry changed. Refresh and try again.')
      requireThat(githubCalls.length === 0 && (await invites())?.some((item) => item.entryId === team.id),
        'stale decision called GitHub or closed the invitation')
      for (const response of ['private', 'missing-repo', 'missing-readme'] as const) {
        github = response
        await request([decide, { ...accept, override_repo_check: true }], 'owner', 409, 'Repository is not public or has no README')
      }
      for (const response of ['limited', 'offline'] as const) {
        github = response
        await request([decide, accept], 'owner', 503, 'GitHub repository check unavailable')
      }
      requireThat((await invites())?.some((item) => item.entryId === team.id), 'failed repo check closed the invitation')
      github = 'public'
      afterReadme = () => sqlite.prepare('UPDATE mwm_entries SET revision = revision + 1 WHERE id = ?').run(team.id)
      try {
        await request([decide, accept], 'owner', 409, 'The entry changed. Refresh and try again.')
      } finally {
        afterReadme = () => {}
      }
      requireThat((await invites())?.some((item) => item.entryId === team.id), 'revision changed during repo check and invitation was closed')
      const accepted = await request<Revision>([decide, { ...accept, revision: team.revision + 1 }], 'owner')
      const roster = sqlite.prepare('SELECT state FROM mwm_entry_members WHERE entry_id = ? ORDER BY role').all(team.id)
      requireThat(accepted.revision === team.revision + 2 && accepted.repoCheck === 'verified'
        && roster.map((row) => row.state).join(',') === 'confirmed,revoked'
        && (await invites())?.length === 0, 'acceptance left an invitation open or changed confirmed membership')
      requireThat(sqlite.prepare('SELECT count(*) AS n FROM mwm_stamps WHERE entry_id = ?').get(team.id)?.n === 1,
        'acceptance should award a stamp only to the confirmed lead')
      const own = await request<Me>(me)
      const published = await request<Passport>(passport(lead.handle), '')
      requireThat(own.rewards?.acceptedBuilds === 1 && own.rewards.stickerWeeks.join(',') === '4'
        && own.passport?.stamps.some(stamp => stamp.entry_id === team.id && stamp.stamped_at && stamp.on_time)
        && published.stamps.length === 0 && published.milestone === 0 && published.stickerWeeks.length === 0,
      'private on-time acceptance should change only the owner’s stamp, sticker and milestone')

      const warmup = await request<Revision>([create, submission(0)])
      github = 'offline'
      const overridden = await request<Revision>([decide, {
        id: warmup.id, decision: 'accepted', revision: warmup.revision, override_repo_check: true, note: 'Reviewed manually',
      }], 'owner')
      const note = sqlite.prepare('SELECT note FROM mwm_review_log WHERE entry_id = ?').get(warmup.id)?.note
      requireThat(overridden.repoCheck === 'overridden' && note === 'Reviewed manually\nrepo check overridden',
        'override should be saved in the review history')
    })
    await check('An entry that crosses midnight before its final write is rejected', async () => {
      requireThat(lead && minor, 'fixture registration failed')
      mock.timers.setTime(+DEADLINE - 500)
      beforePrepare = (sql) => {
        if (sql.includes('WHERE p.handle IN')) mock.timers.setTime(+DEADLINE)
      }
      try {
        await request([create, submission(4, [lead.handle])], 'minor', 400, 'The final deadline has passed')
        requireThat(!sqlite.prepare('SELECT 1 FROM mwm_entries WHERE lead_id = ?').get(minor.id), 'a late entry was written')
      } finally {
        beforePrepare = () => {}
      }
    })
    await check('Every release opens its own brief and submission, then all writes close at the deadline', async () => {
      mock.timers.setTime(+REGISTRATION_OPENS - 1)
      const upcoming = await rawRequest([challenges])
      requireThat(upcoming.headers.get('X-Mwm-Registration-Phase') === 'upcoming'
        && upcoming.headers.get('X-Mwm-Submission-Phase') === 'upcoming'
        && upcoming.headers.get('X-Mwm-Open-Weeks') === '', 'incorrect pre-registration state')
      mock.timers.setTime(+REGISTRATION_OPENS)
      await request([register, registration('Release verifier')], 'phase-maker')
      const builds: Revision[] = []
      for (const week of WEEKS) {
        mock.timers.setTime(+week.opens - 250)
        const before = await rawRequest([challenges])
        const previews = await before.json() as MwmChallenge[]
        requireThat(before.headers.get('X-Mwm-Refresh-In') === '60000'
          && before.headers.get('Cache-Control') === 'public, max-age=30'
          && !('mustHave' in previews[week.id]!), 'challenge data counted down to the release or leaked early')
        const detail = await rawRequest([`${challenges}/${week.id}`])
        requireThat(detail.headers.get('X-Mwm-Refresh-In') === '60000'
          && detail.headers.get('Cache-Control') === 'public, max-age=30'
          && !('mustHave' in await detail.json()), 'detail route counted down to the release or leaked early')
        await request([create, submission(week.id)], 'phase-maker', 400, 'Validation failed')
        mock.timers.setTime(+week.opens)
        const after = await rawRequest([challenges])
        requireThat(after.headers.get('X-Mwm-Registration-Phase') === 'open'
          && after.headers.get('X-Mwm-Submission-Phase') === 'open'
          && after.headers.get('X-Mwm-Open-Weeks') === WEEKS.slice(0, week.id + 1).map(item => item.id).join(','),
        'open selection missed an earlier challenge or included a sealed one')
        const released = await request<MwmChallenge>([`${challenges}/${week.slug}`], '')
        requireThat('mustHave' in released, 'released brief did not reach the detail route')
        builds.push(await request<Revision>([create, submission(week.id)], 'phase-maker'))
      }
      mock.timers.setTime(+DEADLINE)
      const closed = await rawRequest([challenges])
      requireThat(closed.headers.get('X-Mwm-Registration-Phase') === 'closed'
        && closed.headers.get('X-Mwm-Submission-Phase') === 'closed'
        && closed.headers.get('X-Mwm-Open-Weeks') === '', 'closed schedule still offers submissions')
      await request([entry(builds[0]!.id), { revision: 0, project_title: 'Too late' }], 'phase-maker', 400, 'The final deadline has passed')
      const account = await request<Me>(me, 'phase-maker')
      requireThat(account.entries?.length === 5 && account.rewards?.helloMaker, 'read access or warm-up reward disappeared at close')
    })
    await check('Reviewers see due times, can request changes and award all milestones after close', async () => {
      mock.timers.setTime(+WEEKS[0]!.opens)
      const { participant: teammate } = await request<Registration>([register, registration('Pending teammate')], 'phase-teammate')
      const account = await request<Me>(me, 'phase-maker')
      const maker = account.participant
      requireThat(maker && account.entries?.length === 5, 'missing phase fixture')
      const lookup = async () => (await request<MwmAdminData>([adminData], 'owner')).entries.filter(row => row.lead_id === maker.id)
      await request([adminData], '', 401, 'Sign in required')
      await request([adminData], 'phase-maker', 403, 'Organizer access required')
      const adminEntries = await lookup()
      const first = adminEntries.find(row => row.week === 1)
      requireThat(first && Date.parse(first.review_due_at!) - Date.parse(first.submitted_at) === REVIEW_HOURS * 3_600_000,
        'first review due time must be based on submission')
      await request([entry(first.id), { revision: first.revision, invite_handles: [teammate.handle] }], 'phase-maker')
      requireThat((await lookup()).find(row => row.id === first.id)?.review_due_at === first.review_due_at,
        'inviting a teammate reset the review timer')

      mock.timers.setTime(+WEEKS[4]!.opens)
      const changed = await request<Revision>([decide, { id: first.id, revision: first.revision + 1, decision: 'requires_action', note: 'Show the complete demo' }], 'owner')
      const reply = await request<Me>(me, 'phase-maker')
      requireThat(reply.passport?.states.some(state => state.week === 1 && state.status === 'requires_action'), 'maker did not receive the decision')
      await request([entry(first.id), { revision: changed.revision, project_title: 'Updated demo build' }], 'phase-maker')
      const latest = (await lookup()).find(row => row.id === first.id)
      const log = sqlite.prepare(`SELECT created_at FROM mwm_review_log WHERE entry_id = ? AND new_status = 'pending_review'`).get(first.id)
      requireThat(latest && log && latest.status === 'pending_review'
        && Date.parse(latest.review_due_at!) - Date.parse(String(log.created_at)) === REVIEW_HOURS * 3_600_000,
      'resubmission did not return to review with a new due time')

      mock.timers.setTime(+DEADLINE)
      await request([invite(first.id), { action: 'accept' }], 'phase-teammate', 400, 'The final deadline has passed')
      await request([invite(first.id), { action: 'decline' }], 'phase-teammate')
      github = 'public'
      for (const row of await lookup()) {
        await request([decide, { id: row.id, revision: row.revision, decision: 'accepted' }], 'owner')
      }
      requireThat((await lookup()).every(row => row.status === 'accepted' && row.review_due_at === null),
        'accepted builds still show as due')
      const passport = await request<Me>(me, 'phase-maker')
      requireThat(passport.rewards?.finisher && passport.rewards.stickerWeeks.join(',') === '1,2,3,4'
        && passport.passport?.stamps.length === 5, 'accepted challenges did not award the finisher and stamps')
    })
    await check('Private proof is validated, consumed once and only exported as an organizer’s signed link', async () => {
      mock.timers.setTime(+WEEKS[2]!.opens - 1)
      await request([register, registration('Proof verifier')], 'proof-maker')
      const attachment: Route = [uploadUrl, { week: 2, contentType: 'video/mp4', size: 1024 }]
      await request(attachment, 'proof-maker', 400, 'Choose an open challenge week')
      mock.timers.setTime(+WEEKS[2]!.opens)
      const pending = await request<{ url: string, key: string, draftId: string, headers: Record<string, string> }>(
        attachment, 'proof-maker',
      )
      const put = new URL(pending.url)
      requireThat(put.searchParams.get('X-Amz-Expires') === '900' && pending.headers['If-None-Match'] === '*',
        'proof upload does not have the create-only 15-minute grant')
      const body = { ...submission(2), project_title: '=Local proof demo', proof_video_key: pending.key, draftId: pending.draftId }
      await request([create, body], 'proof-maker', 400, 'Upload the proof video again')
      proofObjects.set(put.pathname, { 'Content-Length': '1024', 'Content-Type': 'video/mp4' })
      const build = await request<Revision>([create, body], 'proof-maker')
      await request([create, body], 'proof-maker', 409, 'The entry or upload changed. Refresh and try again.')

      const video: Route = [`${adminVideo}?id=${build.id}`]
      await request(video, 'proof-maker', 403, 'Organizer access required')
      const { url } = await request<{ url: string }>(video, 'owner')
      requireThat(new URL(url).searchParams.get('X-Amz-Expires') === '600', 'proof view grant is not limited to ten minutes')
      await request([decide, { id: build.id, revision: build.revision, decision: 'accepted' }], 'owner')
      const published = await request<Record<string, unknown>>([entry(build.id)], '')
      requireThat(published.video_url === body.video_url && !('proof_video_key' in published), 'public build leaked private proof')
      const exported = await rawRequest([adminExport], 'owner')
      const csv = await exported.text()
      requireThat(exported.ok && csv.includes('"\'=Local proof demo"') && !csv.includes(pending.key),
        'CSV exported a formula or private proof key')
    })
    const MINUTE = 60_000
    const at = (time: number | Date) => { mock.timers.setTime(+time); forgetMwmSprint() }
    const ist = (local: string) => +istInstant(local)
    const schedule = () => request<AdminSchedule>([adminChallenges], 'owner')
    const save = async (week: number, change: object, status = 200, message?: string) => {
      const current = (await schedule()).challenges[week]!
      return request([adminChallenges, { ...current, ...change }], 'owner', status, message)
    }
    const setDeadline = async (deadline: unknown, status = 200, message?: string) =>
      request([adminDeadline, { deadline, revision: (await schedule()).sprint.revision }], 'owner', status, message)
    /** Status, headers and body: a leak anywhere in the response counts. */
    const whole = async (route: Route, id = '') => {
      const response = await rawRequest(route, id)
      return { status: response.status, headers: response.headers,
        text: [response.status, response.statusText, JSON.stringify([...response.headers]), await response.text()].join('\n') }
    }
    const open = [challenges, publicSprint, freshSprint, '/llms.txt', '/llms-full.txt'].map(path => [path] as Route)
    const assertSealed = (text: string, week: (typeof WEEKS)[number], where: string) => {
      const found = marks(week).filter(mark => text.toLowerCase().includes(mark.toLowerCase()))
      requireThat(!found.length, `${where} gave away week ${week.id}: ${found.join(', ')}`)
    }
    await check('Until the millisecond a week opens, no response holds its name, brief, date or build day', async () => {
      at(WEEKS[1]!.opens)
      const { participant: member } = await request<Registration>([register, registration('Seal member')], 'seal-member')
      await request([register, registration('Seal lead')], 'seal-lead')
      for (const week of WEEKS.slice(2)) {
        at(week.opens)
        const team = await request<Revision>([create, submission(week.id, [member.handle])], 'seal-lead')
        for (const before of [+week.opens - 3 * 60 * MINUTE, +week.opens - 1]) {
          at(before)
          const attempts: [Route, string, number][] = [
            ...open.map((route): [Route, string, number] => [route, '', 200]),
            [[`${challenges}/${week.id}`], '', 200], [[`${challenges}/${week.slug}`], '', 404], [me, 'seal-member', 200],
            [[create, submission(week.id)], 'seal-member', 400],
            [[uploadUrl, { week: week.id, contentType: 'video/mp4', size: 1024 }], 'seal-member', 400],
            [[invite(team.id), { action: 'accept' }], 'seal-member', 400],
          ]
          for (const [route, id, status] of attempts) {
            const response = await whole(route, id)
            requireThat(response.status === status, `${route[0]} before week ${week.id}: HTTP ${response.status}`)
            // A later week must stay hidden as well.
            for (const sealed of WEEKS.slice(week.id)) assertSealed(response.text, sealed, route[0])
          }
          const [guess, nonsense] = [await whole([`${challenges}/${week.slug}`]), await whole([`${challenges}/no-such-week`])]
          requireThat(guess.text === nonsense.text, 'a right guess of a sealed name answers differently from a wrong one')
          const preview = await request([`${challenges}/${week.id}`], '')
          requireThat(isDeepStrictEqual(preview, { id: week.id, label: SEALED, dropsAt: null }), 'a sealed week shows more than "To be revealed"')
        }
        at(week.opens)
        const list = await request<MwmChallenge[]>([challenges], '')
        const detail = await request<MwmChallenge>([`${challenges}/${week.slug}`], '')
        for (const shown of [list[week.id]!, detail]) {
          requireThat(shown.label === week.title && shown.dropsAt === week.opens.toISOString() && JSON.stringify(shown).includes(brief(week.id)),
            `week ${week.id} was held back at its reveal`)
        }
        const { weeks } = await request<SprintInfo>([publicSprint], '')
        requireThat(isDeepStrictEqual(weeks[week.id], { id: week.id, title: week.title, short: week.short, opens: week.opens.toISOString(), build: week.build }),
          `the schedule held back week ${week.id}`)
        requireThat((await whole(['/llms.txt'])).text.includes(week.title) && (await whole(['/llms-full.txt'])).text.includes(week.build!.event),
          `llms.txt held back week ${week.id}`)
        await request([uploadUrl, { week: week.id, contentType: 'video/mp4', size: 1024 }], 'seal-member')
        await request([invite(team.id), { action: 'accept' }], 'seal-member')
        for (const later of WEEKS.slice(week.id + 1)) for (const route of open) assertSealed((await whole(route)).text, later, route[0])
      }
    })
    await check('Refresh and cache headers are the same at every moment while a week is sealed', async () => {
      const flat = async (paths: string[], when: string, refresh = '60000', maxAge = 30) => {
        for (const path of paths) {
          const { headers } = await whole([path])
          requireThat(headers.get('X-Mwm-Refresh-In') === refresh && headers.get('Cache-Control') === `public, max-age=${maxAge}`,
            `${path} ${when}: ${headers.get('X-Mwm-Refresh-In')}, ${headers.get('Cache-Control')}`)
        }
      }
      for (const week of WEEKS.slice(2)) {
        for (const before of [180 * MINUTE, 8 * MINUTE, MINUTE / 2, 1]) {
          at(+week.opens - before)
          await flat([challenges, `${challenges}/${week.id}`], `${before} ms before week ${week.id}`)
        }
      }
      // The other boundaries are public, so they may shorten the wait.
      at(+REGISTRATION_OPENS - 10_000)
      await flat([challenges], 'before registration', '10000', 10)
      sqlite.exec('UPDATE mwm_challenges SET opens_at = NULL WHERE week = 4')
      try {
        at(+WEEKS[4]!.opens - 1)
        await flat([challenges, `${challenges}/4`], 'with an unscheduled week')
        at(+DEADLINE - 10_000)
        await flat([challenges, `${challenges}/4`], 'before the deadline', '10000', 10)
      } finally {
        sqlite.prepare('UPDATE mwm_challenges SET opens_at = ? WHERE week = 4').run(WEEKS[4]!.opens.toISOString())
      }
    })
    await check('A warm cache may show a reveal up to 30 s late, never early, and ?fresh=1 shows it on time', async () => {
      const week = WEEKS[3]!
      const cached = [publicSprint, '/llms.txt', '/llms-full.txt'].map(path => [path] as Route)
      const shown = async (path: string) => (await request<SprintInfo>([path], '')).weeks[3]!.title === week.title
      const reveal = +week.opens + 15_000
      // Set the clock alone, without at(): these reads must use the copy that is already cached.
      const tick = (time: number) => mock.timers.setTime(time)
      try {
        at(+week.opens - 10_000)
        for (const route of cached) assertSealed((await whole(route)).text, week, route[0])
        // An organizer on another isolate postpones the week, so this isolate keeps its cached copy.
        sqlite.prepare('UPDATE mwm_challenges SET opens_at = ? WHERE week = 3').run(new Date(reveal).toISOString())
        for (const time of [+week.opens, reveal - 1]) {
          tick(time)
          for (const route of [...cached, [freshSprint], [challenges]] as Route[]) assertSealed((await whole(route)).text, week, `${route[0]} at the old time`)
        }
        const fresh = await whole([freshSprint])
        requireThat(fresh.headers.get('Cache-Control') === 'no-store', 'a fresh schedule can be cached')
        tick(reveal)
        requireThat(await shown(freshSprint), '?fresh=1 missed the exact instant')
        assertSealed((await whole([freshSprint])).text, WEEKS[4]!, freshSprint)
        tick(+week.opens - 10_000 + 30_000)
        for (const route of cached) requireThat((await whole(route)).text.includes(week.title), `${route[0]} was more than 30 s old`)
        publicAllowed = false
        await request([freshSprint], '', 429)
        requireThat(await shown(publicSprint), 'the cached schedule needs the limiter')
      } finally {
        publicAllowed = true
        sqlite.prepare('UPDATE mwm_challenges SET opens_at = ? WHERE week = 3').run(week.opens.toISOString())
        forgetMwmSprint()
      }
    })
    const editing = ist('2026-12-25T12:00')
    await check('Only organizers can read or edit the schedule, and only from this site', async () => {
      at(editing)
      const before = await schedule()
      for (const route of [[adminChallenges], [adminChallenges, before.challenges[3]!], [adminDeadline, before.sprint]] as Route[]) {
        for (const [id, status, message] of [['', 401, 'Sign in required'], ['phase-maker', 403, 'Organizer access required']] as const) {
          const response = await whole(route, id)
          requireThat(response.status === status && response.text.includes(message), `${route[0]} as ${id || 'guest'}: HTTP ${response.status}`)
          for (const week of WEEKS.slice(3)) assertSealed(response.text, week, route[0])
        }
        // A read changes nothing, so it needs no Origin check; without CORS headers another site cannot see the answer.
        if (route[1]) await request(route, 'owner', 403, 'Origin not allowed', { Origin: 'https://invalid.example' })
        else requireThat(!(await rawRequest(route, 'owner', { Origin: 'https://invalid.example' })).headers.has('Access-Control-Allow-Origin'), 'another site can read the schedule')
      }
      const read = await whole([adminChallenges], 'owner')
      requireThat(read.headers.get('Cache-Control') === 'private, no-store', 'sealed weeks could be cached')
      requireThat(isDeepStrictEqual(await schedule(), before), 'a refused edit was saved')
      requireThat(before.sprint.deadline === '2027-01-20' && before.challenges[3]!.reveal === FIXTURES[1].reveal
        && before.challenges[3]!.title === WEEKS[3]!.title && before.challenges[3]!.buildDate === WEEKS[3]!.build!.date, 'the editor got the wrong schedule')
    })
    await check('An edit records its author, and a stale revision cannot overwrite it', async () => {
      const stale = 'The schedule changed. Refresh and try again.'
      const before = await schedule()
      const week = before.challenges[2]!
      await save(2, { title: ' New title ', stretch: ['One', ' ', 'Two'] })
      const after = (await schedule()).challenges[2]!
      requireThat(after.title === 'New title' && after.stretch.join() === 'One,Two' && after.revision === week.revision + 1
        && after.updated_by === ownerEmail && after.updated_at === new Date(editing).toISOString(), 'edit was not recorded')
      await request([adminChallenges, { ...week, title: 'Stale' }], 'owner', 409, stale)
      requireThat((await schedule()).challenges[2]!.title === 'New title', 'a stale edit overwrote a newer one')
      requireThat((await request<SprintInfo>([publicSprint], '')).weeks[2]!.title === 'New title', 'the public title did not follow the edit at once')
      await save(2, { title: '' }, 400, 'Title is required')
      await save(2, { mustHave: [] }, 400, 'Must have needs at least one line')
      await save(2, { title: week.title, stretch: week.stretch })
      await setDeadline('2027-01-22')
      const moved = (await schedule()).sprint
      requireThat(moved.deadline === '2027-01-22' && moved.revision === before.sprint.revision + 1 && moved.updated_by === ownerEmail, 'deadline edit was not recorded')
      await request([adminDeadline, before.sprint], 'owner', 409, stale)
      requireThat((await schedule()).sprint.deadline === '2027-01-22', 'a stale deadline overwrote a newer one')
      await setDeadline(before.sprint.deadline)
      await save(3, { title: 'Sealed rename' })
      for (const route of open) requireThat(!(await whole(route)).text.includes('Sealed rename'), `${route[0]} showed the new name of a sealed week`)
      await save(3, { title: WEEKS[3]!.title })
    })
    await check('Reveal times stay ordered, in the future and before the deadline; an opened week keeps its time', async () => {
      at(editing + MINUTE)
      const fixed = 'This week has already opened, so its reveal time is fixed'
      for (const reveal of ['2027-01-05T10:00', '']) await save(2, { reveal }, 400, fixed)
      await save(2, { buildWhat: 'Changed after opening' })
      await save(2, { buildWhat: WEEKS[2]!.build!.what })
      for (const reveal of [istLocal(new Date()), '2026-12-22T10:00']) {
        const { statusMessage } = await save(3, { reveal }, 400) as { statusMessage: string }
        requireThat(statusMessage.startsWith('The reveal time must be in the future'), 'a reveal could be set in the past')
      }
      for (const reveal of [FIXTURES[2].reveal, '2027-01-19T10:00']) await save(3, { reveal }, 400, 'Weeks must open in order')
      await save(4, { reveal: '2027-01-21T00:00' }, 400, 'The reveal time must be before the final deadline')
      at(editing + 3 * MINUTE)
      for (const reveal of ['2027-02-30T10:00', '2027-01-08', '08/01/2027 10:00', null]) await save(3, { reveal }, 400, 'Choose a valid reveal date and time')
      await setDeadline('2027-01-17', 400, 'The final deadline must be after every reveal time')
      await save(4, { reveal: '2027-01-18T00:00' })
      await setDeadline('2027-01-17', 400, 'The final deadline must be after every reveal time') // exactly on the reveal
      await setDeadline('2027-02-30', 400, 'Choose a valid final deadline')
      await save(4, { reveal: FIXTURES[2].reveal })
      requireThat((await schedule()).challenges.every(({ opens }, i) => opens === WEEKS[i]!.opens.toISOString()), 'a refused time was saved')
    })
    await check('A save that loses a race with another organizer changes nothing', async () => {
      at(editing + 5 * MINUTE)
      const race = async (statement: string, other: string, attempt: () => Promise<unknown>) => {
        const row = () => JSON.stringify([sqlite.prepare('SELECT * FROM mwm_challenges ORDER BY week').all(), sqlite.prepare('SELECT * FROM mwm_sprint').all()])
        const before = row()
        let expected = ''
        beforePrepare = (sql) => {
          if (!sql.startsWith(statement) || expected) return
          sqlite.exec(other)
          expected = row()
        }
        try {
          await attempt()
          requireThat(expected && row() === expected, 'the losing save was written')
        } finally {
          beforePrepare = () => {}
          for (const { id, opens } of WEEKS) sqlite.prepare('UPDATE mwm_challenges SET opens_at = NULL WHERE week = ? AND opens_at != ?').run(id, opens.toISOString())
          for (const { id, opens } of WEEKS) sqlite.prepare('UPDATE mwm_challenges SET opens_at = ? WHERE week = ?').run(opens.toISOString(), id)
          sqlite.prepare('UPDATE mwm_sprint SET final_deadline = ?').run(DEADLINE.toISOString())
        }
        requireThat(row() === before, 'fixture was not restored')
      }
      const message = 'The schedule changed. Refresh and try again.'
      const later = () => save(3, { reveal: '2027-01-12T10:00' }, 409, message)
      await race('UPDATE mwm_challenges', "UPDATE mwm_challenges SET opens_at = '2027-01-12T01:00:00.000Z' WHERE week = 4", later)
      await race('UPDATE mwm_challenges', "UPDATE mwm_sprint SET final_deadline = '2027-01-07T18:30:00.000Z'", later)
      await race('UPDATE mwm_challenges', "UPDATE mwm_challenges SET opens_at = '2026-12-25T01:00:00.000Z' WHERE week = 3", later)
      await race('UPDATE mwm_sprint', "UPDATE mwm_challenges SET opens_at = '2027-01-19T20:00:00.000Z' WHERE week = 4", () => setDeadline('2027-01-19', 409, message))
    })
    await check('A moved, postponed or unscheduled reveal decides at once what is open', async () => {
      at(editing + 7 * MINUTE)
      await request([register, registration('Moved')], 'moved-maker')
      const sealed = async (week: number) => {
        await request([create, submission(week as WeekId)], 'moved-maker', 400, 'Validation failed')
        for (const route of open) assertSealed((await whole(route)).text, WEEKS[week]!, route[0])
      }
      await save(3, { reveal: '2027-01-05T21:05' })
      at(ist('2027-01-05T21:05') - 1)
      await sealed(3)
      at(ist('2027-01-05T21:05'))
      requireThat(JSON.stringify(await request([challenges], '')).includes(brief(3)), 'the moved week did not open')
      await request([create, submission(3)], 'moved-maker')

      await save(4, { reveal: '' })
      const cleared = (await schedule()).challenges[4]!
      requireThat(cleared.reveal === '' && cleared.opens === null && cleared.title === WEEKS[4]!.title, 'unscheduling lost the draft')
      at(+WEEKS[4]!.opens + MINUTE)
      await sealed(4)
      await save(4, { reveal: '2027-01-19T18:30' })
      at(ist('2027-01-19T18:30') - 1)
      await sealed(4)
      at(ist('2027-01-19T18:30'))
      await request([create, submission(4)], 'moved-maker')
    })
    await check('Moving the deadline closes and reopens submissions, uploads and registration at once', async () => {
      const upload: Route = [uploadUrl, { week: 4, contentType: 'video/mp4', size: 1024 }]
      at(ist('2027-01-20T09:00'))
      await setDeadline('2027-01-18', 400)
      await setDeadline('2027-01-21')
      at(+DEADLINE) // the old deadline
      const { participant } = await request<Registration>([register, registration('Extended')], 'extended-maker')
      requireThat(participant.id, 'registration did not follow the new deadline')
      await request(upload, 'extended-maker')
      await request([create, submission(4)], 'extended-maker')
      const { deadline } = await request<SprintInfo>([publicSprint], '')
      requireThat(+new Date(deadline) === +DEADLINE + 24 * 60 * MINUTE && (await whole(['/llms.txt'])).text.includes('21 January 2027'), 'the public deadline did not move')

      at(+DEADLINE - MINUTE)
      await setDeadline('2027-01-20')
      at(DEADLINE)
      await request([register, registration('Too late')], 'late-maker', 400, 'Registration is closed')
      await request(upload, 'extended-maker', 400, 'Choose an open challenge week')
      await request([create, submission(3)], 'extended-maker', 400, 'The final deadline has passed')
      requireThat((await rawRequest([challenges])).headers.get('X-Mwm-Open-Weeks') === '', 'weeks are still open after the deadline')
      await setDeadline('2027-01-20', 400, 'The final deadline must be in the future')
      await setDeadline('2027-01-23')
      await request([create, submission(3)], 'extended-maker')
      await setDeadline('2027-01-21')
    })
    await check('Without the tables nothing opens, and pages fall back to what was announced', async () => {
      at(+WEEKS[4]!.opens + MINUTE)
      for (const table of ['mwm_challenges', 'mwm_sprint']) {
        sqlite.exec(`ALTER TABLE ${table} RENAME TO ${table}_gone`)
        forgetMwmSprint()
        const logged = mock.method(console, 'error', () => {})
        try {
          for (const [route, id] of [[[challenges], ''], [[`${challenges}/4`], ''], [[create, submission(4)], 'seal-member'], [[register, registration('No table')], 'no-table']] as [Route, string][]) {
            const { status, text } = await whole(route, id)
            requireThat([500, 503].includes(status), `${route[0]} without ${table}: HTTP ${status}`)
            for (const week of WEEKS.slice(2)) assertSealed(text, week, route[0])
          }
          const shown = await request<SprintInfo>([publicSprint], '')
          requireThat(isDeepStrictEqual(shown, { deadline: DEADLINE.toISOString(),
            weeks: DEFAULT_SPRINT.weeks.map(({ id, title, short, opens, build }) => ({ id, title, short, opens: opens?.toISOString() ?? null, build })) }), 'fallback schedule is wrong')
        } finally {
          logged.mock.restore()
          sqlite.exec(`ALTER TABLE ${table}_gone RENAME TO ${table}`)
          forgetMwmSprint()
        }
      }
    })
    await check('Only the authenticated bootstrap owner is protected from revocation', async () => {
      sqlite.prepare('INSERT INTO admin_users (clerk_user_id, email, organizer) VALUES (?, ?, 1)').run('former', ownerEmail)
      sqlite.prepare('UPDATE admin_users SET email = ?, via_bootstrap = 0 WHERE clerk_user_id = ?').run('old@example.com', 'owner')
      const former = await request<{ canEdit: boolean }>([organizers], 'former')
      requireThat(!former.canEdit, 'cached owner email gave the former owner edit access')
      const current = await request<{ canEdit: boolean, users: { clerk_user_id: string, owner: boolean }[] }>([organizers], 'owner')
      requireThat(current.canEdit && current.users.filter((user) => user.owner).map((user) => user.clerk_user_id).join() === 'owner',
        'the organizer list marked the wrong owner')
      const revoke = (id: string): Route => [`${organizers}/decide`, { clerk_user_id: id, organizer: false }]
      await request(revoke('owner'), 'owner', 400, 'The owner cannot be changed')
      await request(revoke('former'), 'owner')
      await request([organizers], 'former', 403, 'Organizer access required')
    })
    await check('CSP reports share the Cloudflare client IP bucket across Netlify header values', async () => {
      for (let i = 0; i <= 60; i++) {
        await request([csp, {}], '', i < 60 ? 415 : 429, undefined,
          { 'CF-Connecting-IP': '192.0.2.1', 'X-NF-Client-Connection-IP': `198.51.100.${i + 1}` })
      }
    })
  } finally {
    githubFetch.mock.restore()
    mock.timers.reset()
    hook.deregister()
  }
}

async function main() {
  base = new URL(process.argv[2] ?? 'http://localhost:3000').origin
  const guest = await api<Me>(me)
  await check('Guest /me is private and reports account state', () => {
    requireThat(guest.headers.get('cache-control') === 'private, no-store', 'expected private, no-store')
    sameKeys(guest.data, guest.data.enabled === false ? ['enabled'] : ['enabled', 'signedIn'])
    requireThat(guest.data.enabled === false || (guest.data.enabled === true && guest.data.signedIn === false),
      'unexpected signed-out response')
  })
  if (guest.data.enabled === false) {
    for (const route of writes) await check(`Accounts disabled: POST ${route[0]} returns 503`, () =>
      api(route, { status: 503, message: 'Registration opens soon' }))
    return
  }
  console.log('SKIP: Accounts disabled (requires NUXT_PUBLIC_MWM_ACCOUNTS=false)')
  for (const route of [...writes, [photo] as Route, ...admin]) await check(
    `Signed out: ${route[1] ? 'POST' : 'GET'} ${route[0]} returns 401`, () =>
      api(route, { status: 401, message: 'Sign in required' }))
  await check('Local D1 enforces foreign keys', () =>
    requireThat(dbNumber('PRAGMA foreign_keys', 'foreign_keys') === 1, 'foreign keys are disabled'))
  const key = 'NUXT_CLERK_SECRET_KEY'
  for (const name of [key, 'NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY']) {
    if (process.env[name] !== undefined) continue
    try { process.env[name] = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'))[name] ?? '' }
    catch { throw new CheckError('could not read .env for the Clerk development keys') }
  }
  requireThat(process.env[key]?.startsWith('sk_test_'), 'configure NUXT_CLERK_SECRET_KEY with a Clerk development key')
  const sessions: string[] = []
  for (const [i, label] of ['A', 'B', 'C', 'D', 'E', 'F'].entries()) {
    const id = await clerkField('/users', {
      email_address: [`${prefix}${i + 1}+clerk_test@example.com`],
      first_name: 'API Test', last_name: label, skip_password_requirement: true,
    }, 'id')
    clerkIds.push(id)
    const session = await signIn(id)
    sessions.push(session)
    if (i === 0 && !(await check('A fresh Clerk token signs in to /me', async () => {
      const { data } = await api<Me>(me, { session })
      requireThat(data.signedIn && data.registered === false, 'check the dev Clerk keys and token authorized-party claim (azp)')
      return true
    }))) return
  }
  cleanD1 = true
  const [a, b, c, d, e, f] = sessions as [string, string, string, string, string, string]
  for (const [label, origin] of [['Missing', null], ['Wrong', 'https://invalid.example']] as const) {
    await check(`${label} Origin returns 403`, () =>
      api([register, registration('A')], { session: a, origin, status: 403, message: 'Origin not allowed' }))
  }

  const replies = []
  for (const [i, session] of sessions.slice(0, 5).entries()) {
    const label = 'ABCDE'[i]!
    replies.push(await check(`Register ${label}`, async () => {
      const { data } = await api<Registration>([register, registration(label, i !== 1)], { session })
      sameKeys(data, ['ok', 'participant'])
      requireThat(data.ok && data.participant?.id && data.participant.public_listing_consent === Number(i !== 1) &&
        HANDLE_RE.test(data.participant.handle), 'invalid registration response or consent')
      return data.participant
    }))
  }
  const [pa, pb, pc, pd, pe] = replies
  await check('Repeat register returns the same participant and one D1 row', async () => {
    requireThat(pa, 'A must be registered')
    const { data } = await api<Registration>([register, registration('A repeat')], { session: a })
    requireThat(isDeepStrictEqual(data, { ok: true, participant: pa }), 'repeat registration changed the response')
    requireThat(dbNumber(`SELECT count(*) AS count FROM mwm_participants WHERE ${emailScope}
      AND clerk_user_id=${quote(clerkIds[0]!)}`) === 1, 'expected exactly one registration in local D1')
  })
  await check('Registered /me shows the passport number and handle', async () => {
    const { data } = await api<Me>(me, { session: a })
    requireThat(data.enabled && data.signedIn && data.registered && data.participant &&
      data.participant.id === pa?.id && /^MWM-27-[A-HJ-NP-Z2-9]{5}$/.test(data.participant.passport_number) &&
      data.participant.handle === pa.handle, 'unexpected registered /me response')
  })
  await check('Passport photo: saved through the Worker, private to /me, never in the public passport', async () => {
    requireThat(pa, 'A must be registered')
    const upload = async (bytes: Uint8Array, type: string) => fetch(new URL(photo, base), {
      method: 'POST', body: bytes, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25_000),
      headers: { 'Content-Type': type, Origin: base, Accept: 'application/json', Authorization: `Bearer ${await freshToken(a)}` },
    })
    const webp = new Uint8Array([...new TextEncoder().encode('RIFF'), 4, 0, 0, 0, ...new TextEncoder().encode('WEBPVP8 '), 0, 0])
    const status = async (res: Response) => `${res.status} ${(await res.json().catch(() => ({})) as { statusMessage?: string }).statusMessage ?? ''}`.trim()

    requireThat(await status(await upload(webp, 'image/png')) === '415 Upload a WebP or JPEG photo', 'a PNG upload must be refused')
    requireThat(await status(await upload(new TextEncoder().encode('not an image'), 'image/webp'))
      === '400 That file is not a WebP or JPEG photo', 'a fake WebP must be refused')
    const before = await api<Me>(me, { session: a })
    requireThat(before.data.hasPhoto === false && before.data.photoUrl === null, 'expected no photo yet')
    // Nitro's error handler sets its own Cache-Control on a 404; the 200 path sends private, no-store.
    const none = await api([photo], { session: a, status: 404, message: 'No passport photo' })
    requireThat(none.headers.get('x-content-type-options') === 'nosniff' &&
      none.headers.get('cross-origin-resource-policy') === 'same-origin', 'GET /api/mwm/photo must be nosniff and same-origin only')

    const saved = await upload(webp, 'image/webp')
    requireThat(saved.status === 200, `upload failed: ${await status(saved)}`)
    try {
      const after = await api<Me>(me, { session: a })
      requireThat(after.data.hasPhoto === true && after.data.photoUrl?.startsWith('/api/mwm/photo?v=') === true,
        '/me did not report the same-origin photo URL')
      requireThat(!JSON.stringify(after.data).includes('mwm/photos/'), '/me leaked the storage key')
      const own = await fetch(new URL(`${photo}?participant=x&key=x`, base), { headers: { Authorization: `Bearer ${await freshToken(a)}` } })
      const bytes = new Uint8Array(await own.arrayBuffer())
      requireThat(own.status === 200 && own.headers.get('content-type') === 'image/webp' &&
        own.headers.get('cache-control')?.includes('no-store') && bytes.length === webp.length,
        'GET /api/mwm/photo must return the caller\'s own photo, privately, ignoring the query')
      const pub = await api<Passport>(passport(pa.handle))
      requireThat(!/photo/i.test(JSON.stringify(pub.data)), 'public passport mentions a photo')
    } finally {
      const removed = await fetch(new URL(photo, base), {
        method: 'DELETE', headers: { Origin: base, Authorization: `Bearer ${await freshToken(a)}` },
      })
      requireThat(removed.status === 200, 'DELETE /api/mwm/photo failed')
    }
    requireThat((await api<Me>(me, { session: a })).data.hasPhoto === false, 'photo still reported after removal')
  })
  const minor = { ...registration('F'), under18: true, map_count_consent: true }
  await check('Under 18 without guardian consent returns 400', () =>
    validation([register, minor], f, "Under-18s need a parent or guardian's consent"))
  await check('Consenting minor can register and their public passport returns 404', async () => {
    const { data } = await api<Registration>([register, { ...minor, guardian_consent: true }], { session: f })
    requireThat(data.ok && data.participant?.under18 === 1 && data.participant.guardian_consent === 1 &&
      data.participant.public_listing_consent === 0 && data.participant.map_count_consent === 1 &&
      HANDLE_RE.test(data.participant.handle), 'invalid minor registration')
    await api(passport(data.participant.handle), { status: 404, message: 'Not found' })
    await api([consent, consents(true)], { session: f, status: 400, message: 'Public listing is unavailable to under-18s' })
    await api([consent, consents(false, true)], { session: f })
    const { data: profile } = await api<Me>(me, { session: f })
    requireThat(profile.participant?.public_listing_consent === 0 && profile.participant.feature_consent === 1,
      'under-18 consent update allowed listing or lost feature consent')
  })

  for (const [i, route] of admin.entries()) await check(
    `Participant: ${route[1] ? 'POST' : 'GET'} ${route[0]} returns 403`, () =>
      api(route, { session: sessions[i % sessions.length]!, status: 403, message: 'Organizer access required' }))
  requireThat(pa && pb && pc && pd && pe, 'entry checks require five registered adults')
  await check('Former bootstrap access is denied and explicit approval remains valid', async () => {
    const id = quote(clerkIds[0]!)
    const row = `FROM admin_users WHERE clerk_user_id=${id}`
    d1(`INSERT INTO admin_users (clerk_user_id, email, organizer, via_bootstrap, decided_by)
      VALUES (${id}, ${quote(pa.email)}, 1, 1, 'bootstrap')`)
    try {
      for (const route of [['/api/admin/session'], ['/api/admin/mwm/data']] as const) {
        await api(route, { session: a, status: 403, message: 'Organizer access required' })
      }
      requireThat(dbNumber(`SELECT via_bootstrap AS count ${row}`) === 1, 'former bootstrap grant was changed')
      d1(`UPDATE admin_users SET via_bootstrap = 0, decided_by = 'test' WHERE clerk_user_id=${id}`)
      const { data } = await api<{ organizer: boolean, isOwner: boolean }>(['/api/admin/session'], { session: a })
      requireThat(data.organizer && !data.isOwner, 'explicit approval did not grant organizer access')
      await api(['/api/admin/mwm/data'], { session: a })
    } finally {
      d1(`DELETE ${row}`)
    }
  })
  const now = new Date()
  const { weeks, deadline } = toSprint((await api<SprintInfo>(['/api/mwm/sprint'])).data)
  const open = weeks.filter((week) => weekIsOpen(week, now, deadline))
  const week = open.at(-1)?.id
  requireThat(week !== undefined, 'no challenge week is open on the current schedule')
  await check('Upload rollout flag and attachment expiry', async () => {
    const request: Route = [uploadUrl, { week, contentType: 'video/mp4', size: 1024 }]
    if (process.env.NUXT_PUBLIC_MWM_UPLOADS !== 'true') {
      await api(request, { session: a, status: 503, message: 'Video upload is not available' })
      requireThat(dbNumber(`SELECT count(*) AS count FROM mwm_upload_intents WHERE participant_id=${quote(pa.id)}`) === 0,
        'disabled uploads created an intent')
      return
    }
    const issued = Date.now()
    const { data } = await api<{ url: string, key: string }>(request, { session: a })
    requireThat(new URL(data.url).searchParams.get('X-Amz-Expires') === '900', 'PUT window is not 15 minutes')
    const expiry = dbNumber(`SELECT unixepoch(expires_at) AS count FROM mwm_upload_intents
      WHERE key=${quote(data.key)} AND participant_id=${quote(pa.id)} AND consumed_at IS NULL`) * 1000
    requireThat(expiry >= issued + 864e5 - 1000 && expiry <= Date.now() + 864e5, 'attach window is not 24 hours')
  })
  await check('Unknown handle returns 400', async () => {
    const handle = `unknown-${run}`
    const { data } = await api<{ data?: { unknown?: string[] } }>([create, submission(week, [handle])],
      { session: a, status: 400, message: 'Invalid invite handles' })
    requireThat(data.data?.unknown?.length === 1 && data.data.unknown[0] === handle, 'expected one unknown handle')
  })
  await check('Self-invite returns 400', () => api([create, submission(week, [pa.handle])],
    { session: a, status: 400, message: 'You cannot invite yourself' }))
  await check('Third team member returns 400', () => validation(
    [create, submission(week, [pb.handle, pc.handle])], a, 'Invite one teammate by passport handle'))
  const team = await check('A creates an entry for the current open week with one invitation', () =>
    makeEntry(a, week, [pb.handle]))
  if (team) await checkTeam(team, week, { a, b, c, d }, pa, pb, pc.handle)
  await check('Two spam findings disqualify E and a stale review writes no finding', () => checkFindings(e, pe.id, week, open[0]!.id))
  await check('Public rate limiting leaves authenticated /me and writes available', async () => {
    let blocked = false
    for (let i = 0; i < 10 && !blocked; i++) {
      const statuses = await Promise.all(Array.from({ length: 15 }, async () => {
        const response = await fetch(new URL('/api/mwm/challenges', base), { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
        await response.body?.cancel()
        return response.status
      }))
      requireThat(statuses.every((status) => status === 200 || status === 429), 'unexpected challenge feed response')
      blocked = statuses.includes(429)
    }
    requireThat(blocked, 'the public bucket was not exhausted')
    await api(me, { status: 429 })
    const { data } = await api<Me>(me, { session: a })
    requireThat(data.signedIn && data.registered, 'the public bucket blocked the signed-in account')
    await api([consent, consents(true)], { session: a })
  })
}

async function checkTeam(team: Revision, week: WeekId, { a, b, c, d }: Record<'a' | 'b' | 'c' | 'd', string>,
  lead: OwnParticipant, member: OwnParticipant, revokedHandle: string) {
  let revision = team.revision
  const route = entry(team.id)
  await check('A second pending teammate exceeds capacity', () => api(
    [route, { revision, invite_handles: [revokedHandle] }],
    { session: a, status: 409, message: 'An entry can have at most two members' },
  ))
  await check('The lead can replace one pending invite and replace it back', async () => {
    const first = await api<Revision>([route, { revision, revoke_handles: [member.handle], invite_handles: [revokedHandle] }], { session: a })
    const { data } = await api<Me>(me, { session: c })
    const summary = data.invites?.[0]
    requireThat(data.entries?.length === 0 && data.invites?.length === 1 && summary, 'unexpected entry or invite count')
    sameKeys(summary, ['entryId', 'week', 'team_name', 'project_title', 'leadName'])
    requireThat(summary.entryId === team.id && summary.leadName === lead.name, 'unexpected invitation summary')
    const second = await api<Revision>([route, { revision: first.data.revision, revoke_handles: [revokedHandle], invite_handles: [member.handle] }], { session: a })
    revision = second.data.revision
  })
  await check('B can accept the invitation', async () => {
    const { data } = await api<{ ok: true, revision: number, state: EntryMemberRow['state'] }>([invite(team.id), { action: 'accept' }], { session: b })
    requireThat(data.ok && data.state === 'confirmed' && data.revision === revision + 1, 'unexpected invitation response')
    revision = data.revision
  })
  const conflict = { status: 409, message: 'You are already on a team for this week' }
  await check('B cannot create a second team in the same week', () => api([create, submission(week)], { ...conflict, session: b }))
  await check('B cannot accept a second team in the same week', async () => {
    const other = await makeEntry(d, week, [member.handle])
    await api([invite(other.id), { action: 'accept' }], { ...conflict, session: b })
  })
  const edit = { project_title: 'API test updated project' }
  await check("B cannot update A's entry", () =>
    api([route, { ...edit, revision }], { session: b, status: 404, message: 'Not found' }))
  await check("D cannot read A's private entry", () => api([route], { session: d, status: 404, message: 'Not found' }))
  await check('An old revision returns 409', () => api([route, { ...edit, revision: team.revision }], {
    session: a, status: 409, message: 'The entry or upload changed. Refresh and try again.',
  }))
  await check('The current revision updates the entry and increments by one', async () => {
    const { data } = await api<Revision>([route, { ...edit, revision }], { session: a })
    requireThat(data.ok && data.id === team.id && data.revision === revision + 1, 'unexpected revision after update')
    revision = data.revision
  })
  await check('Only confirmed members see entry details after a decline or revocation', async () => {
    for (const session of [c, d]) {
      const { data } = await api<Me>(me, { session })
      // D leads its own team (with B invited), so only A's entry must be gone, along with its roster names.
      requireThat(!data.entries?.some((item) => item.id === team.id) && !data.invites?.some((item) => item.entryId === team.id),
        'former invitee can still see the build or another maker’s name')
    }
    const { data } = await api<Me>(me, { session: b })
    requireThat(data.entries?.some((item) => item.id === team.id && item.summary === submission(week).summary),
      'confirmed member lost access to the build')
  })
  await check('Pending entries and their passport stamps are private', async () => {
    await api([route], { status: 404, message: 'Not found' })
    const { data } = await api<Passport>(passport(lead.handle))
    requireThat(Array.isArray(data.stamps) && data.stamps.length === 0, 'pending entry leaked into passport')
  })
  await check('An accepted entry stays private while B withholds consent', async () => {
    requireThat(dbNumber(`${review(team.id, revision, 'accepted')} RETURNING revision`, 'revision') === revision + 1,
      'local review did not apply')
    await api([route], { status: 404, message: 'Not found' })
    const { data } = await api<Passport>(passport(lead.handle))
    requireThat(data.stamps?.length === 0, 'private accepted entry leaked into passport')
  })
  const before = await check('Map baseline contains only district counts', districtCounts)
  await check('All confirmed members consenting publishes only allowlisted entry fields', async () => {
    await api([consent, consents(true, true)], { session: b })
    const { data } = await api<{ id: string, week: WeekId, project_title: string }>([route])
    sameKeys(data, ['id', 'week', 'team_name', 'project_title', 'summary', 'repo_url', 'demo_url', 'video_url'])
    requireThat(data.id === team.id && data.week === week && data.project_title === edit.project_title, 'unexpected public entry')
    requireThat(!JSON.stringify(data).includes(prefix), 'public response contains a fixture email')
  })
  await check('Map counts the newly public entry and consenting participant without names', async () => {
    const after = await districtCounts()
    requireThat(before && after.participants === before.participants + 1 && after.entries === before.entries + 1,
      'expected one additional participant and entry in the district')
  })
  await check('Withdrawing consent hides B’s passport and the previously public team entry', async () => {
    await api(passport(member.handle))
    await api([consent, consents(false)], { session: b })
    await api(passport(member.handle), { status: 404, message: 'Not found' })
    await api([route], { status: 404, message: 'Not found' })
    const { data } = await api<Me>(me, { session: b })
    requireThat(data.participant?.public_listing_consent === 0 && data.participant.feature_consent === 0,
      'consent withdrawal did not persist')
  })
}

async function checkFindings(session: string, participantId: string, week: WeekId, firstOpen: WeekId) {
  const first = await makeEntry(session, week)
  let second: Pick<Revision, 'id' | 'revision'>
  if (firstOpen !== week) {
    second = await makeEntry(session, firstOpen)
  } else {
    const closed = DEFAULT_SPRINT.weeks.find((item) => item.id !== week)
    requireThat(closed, 'no alternate challenge week exists')
    second = { id: randomUUID(), revision: 0 }
    d1(`INSERT INTO mwm_entries (id, lead_id, week, team_name, project_title, summary, repo_url, bom_cost_inr,
      ai_used, feature_consent, public_listing_consent, checklist, on_time)
      SELECT ${quote(second.id)}, lead_id, ${closed.id}, team_name, project_title, summary, repo_url, bom_cost_inr,
        ai_used, feature_consent, public_listing_consent, checklist, 0
      FROM mwm_entries WHERE id=${quote(first.id)};
      INSERT INTO mwm_entry_members (entry_id, week, participant_id, role, state)
        VALUES (${quote(second.id)}, ${closed.id}, ${quote(participantId)}, 'lead', 'confirmed');`)
    console.log('NOTE: Only one week open. Seeded the second findings entry in a closed week using local D1.')
  }
  const findings = `FROM mwm_findings WHERE participant_id=${quote(participantId)}`
  d1(`${review(first.id, first.revision, 'rejected')}; ${review(second.id, second.revision, 'rejected')}`)
  requireThat(dbNumber(`SELECT count(DISTINCT entry_id) AS count ${findings}
    AND entry_id IN (${quote(first.id)}, ${quote(second.id)}) AND reason='spam' AND superseded_at IS NULL`) === 2,
  'expected two distinct findings')
  requireThat(dbNumber(`SELECT count(*) AS count ${findings}`) === 2, 'expected exactly two findings')
  d1(review(first.id, first.revision, 'rejected'))
  requireThat(dbNumber(`SELECT count(*) AS count ${findings}`) === 2, 'stale review created a finding')
  const { data } = await api<Me>(me, { session })
  requireThat(data.registered && data.disqualified === true, 'expected E to be disqualified in /me')
  await api([create, submission(week)], { session, status: 403, message: 'Participant is disqualified' })
}

try {
  await checkReviewRoutes()
  if (process.argv[2] !== '--review-only') await main()
} catch (error) {
  await check('API smoke test setup', () => { throw error })
} finally {
  if (cleanD1) {
    await check('Participants have no admin_users rows', () =>
      requireThat(dbNumber(`SELECT count(*) AS count FROM admin_users WHERE ${adminScope()}`) === 0, 'unexpected admin rows'))
    await check('Local D1 cleanup (0 fixture rows remain)', cleanupLocalD1)
  }
  let deleted = 0
  for (const id of clerkIds) {
    try {
      const response = await clerk(`/users/${encodeURIComponent(id)}`)
      await response.body?.cancel()
      deleted++
    } catch { /* Attempt cleanup for every created user. */ }
  }
  if (clerkIds.length) await check(`Clerk cleanup (${deleted}/${clerkIds.length} users cleared)`, () =>
    requireThat(deleted === clerkIds.length, 'one or more Clerk deletions failed'))
}
console.log(`\n${failed} failure(s)`)
process.exitCode = failed ? 1 : 0
