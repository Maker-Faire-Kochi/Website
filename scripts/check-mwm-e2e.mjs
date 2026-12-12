// Run during an open submission window against local D1 and
// `NUXT_PUBLIC_MWM_ACCOUNTS=true NUXT_MWM_REPO_CHECK=off npm run dev`.
// a maker signs in by email code, registers and submits; an organizer requests access, is approved in local D1,
// accepts the entry; the maker sees the stamp. Clerk dev test users (+clerk_test, code 424242) and every row are removed.
//   node --env-file=.env scripts/check-mwm-e2e.mjs
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { chromePath } from './chrome-path.mjs'
const BASE = 'http://localhost:3000', OUT = '/tmp/mwm-e2e', RUN = Date.now()
const H = { Authorization: 'Bearer ' + process.env.NUXT_CLERK_SECRET_KEY, 'Content-Type': 'application/json' }
const api = async (p, o) => {
  const res = await fetch('https://api.clerk.com/v1' + p, { headers: H, ...o })
  if (!res.ok) throw new Error(`Clerk fixture ${o.method} failed (${res.status})`)
  return res
}
const d1 = (sql) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'makerfaire-kochi', '--local', '--json', '--command', sql], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0].results
const fixtureIds = []
async function mk(n) {
  const res = await api('/users', { method: 'POST', body: JSON.stringify({ email_address: [`mwm-e2e-${RUN}-${n}+clerk_test@example.com`], first_name: 'E2E', last_name: n, skip_password_requirement: true }) })
  const { id } = await res.json()
  if (typeof id !== 'string' || !id) throw new Error('Clerk fixture response has no user ID')
  fixtureIds.push(id)
}
let browser
let failures = 0
const pages = []
const step = async (name, fn) => {
  try { await fn(); console.log('PASS', name) }
  catch (e) {
    failures++
    console.log('FAIL', name, '-', String(e.message).split('\n')[0].slice(0, 200))
    for (const [i, page] of pages.entries()) await page.screenshot({ path: `${OUT}/fail-${failures}-${i}.png`, fullPage: false }).catch(() => {})
  }
}
const signIn = async (page, email, scope) => {
  await page.locator(`${scope} input[name="identifier"], ${scope} input[type="email"]`).first().fill(email)
  await page.locator(scope).getByRole('button', { name: /^continue$/i }).first().click()
  const code = page.locator(`${scope} input[autocomplete="one-time-code"], ${scope} input[inputmode="numeric"]`).first()
  await code.waitFor({ timeout: 20000 }); await code.pressSequentially('424242', { delay: 60 })
}
try {
  await mk('maker')
  await mk('org')
  browser = await chromium.launch({ executablePath: chromePath(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await (await browser.newContext()).newPage({ viewport: { width: 1440, height: 900 } })
  pages.push(p)
  if (process.env.E2E_TRACE) {
    await p.addInitScript(() => { for (const k of ['pushState', 'replaceState']) { const o = history[k].bind(history); history[k] = (st, t, u) => { if (String(u || '').includes('register')) console.log('HIST ' + k + ' ' + u + ' ' + new Error().stack.split('\n').slice(2, 7).join(' | ')); return o(st, t, u) } } })
    p.on('console', (m) => { if (m.text().startsWith('HIST')) console.log(' ', m.text().slice(0, 900)) })
  }
  if (process.env.E2E_TRACE) p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log('  nav', new URL(f.url()).pathname + new URL(f.url()).search + new URL(f.url()).hash) })
  await p.goto(BASE + '/makewithmakey/register', { waitUntil: 'networkidle' })
  const btn = p.locator('#register').getByRole('button', { name: /sign in/i }).first(); if (await btn.count()) await btn.click()
  await step('maker signs in + registers + submits', async () => {
    await signIn(p, `mwm-e2e-${RUN}-maker+clerk_test@example.com`, '#register')
    await p.locator('#reg-city').waitFor({ timeout: 30000 })
    // Clerk finishes its own post-sign-in navigation (its fallback URL) before we move on.
    await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500)
    await p.locator('#reg-designation').selectOption('student'); await p.locator('#reg-organisation').fill('E2E College')
    await p.locator('#reg-city').fill('Kochi'); await p.locator('#reg-district').selectOption('Ernakulam')
    await p.locator('input[name="reg-buildathon"]').first().check({ force: true })
    await p.locator('#register').getByRole('button', { name: /register/i }).last().click()
    await p.getByText(/MWM-27-/).first().waitFor({ timeout: 20000 })
    await p.screenshot({ path: OUT + '/register-issued.png' })
    await p.getByRole('link', { name: /submit a build/i }).first().click()
    await p.waitForURL(/\/makewithmakey\/submit/, { timeout: 20000 })
    await p.locator('input[name="sub-week"]').first().check({ force: true })
    await p.locator('#sub-team').fill('E2E Team'); await p.locator('#sub-title').fill('Review me build')
    await p.locator('#sub-summary').fill('A small test build that checks the whole review flow end to end.')
    await p.locator('#sub-build-type').selectOption('software')
    await p.locator('#sub-repo').fill('https://github.com/example/test-build'); await p.locator('#sub-bom').fill('500')
    const v = p.locator('#sub-video'); if (await v.isVisible()) await v.fill('https://youtu.be/dQw4w9WgXcQ')
    await p.locator('#submit button[type="submit"]').click()
    await p.getByText(/pending review|pending/i).first().waitFor({ timeout: 20000 })
    await p.screenshot({ path: OUT + '/submit-done.png' })
  })
  const a = await (await browser.newContext()).newPage({ viewport: { width: 1440, height: 900 } })
  pages.push(a)
  await a.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  await step('organizer signs in, requests access, gets approved, opens review', async () => {
    await signIn(a, `mwm-e2e-${RUN}-org+clerk_test@example.com`, 'body')
    await a.getByRole('button', { name: /request organizer access/i }).click({ timeout: 30000 })
    await a.waitForTimeout(3000); await a.screenshot({ path: OUT + '/admin-requested.png' })
    const rows = d1(`SELECT count(*) n FROM admin_users WHERE email LIKE 'mwm-e2e-${RUN}-%'`)
    if (rows[0].n !== 1) throw new Error('expected exactly one admin_users row (the organizer), got ' + rows[0].n)
    d1(`UPDATE admin_users SET organizer = 1, decided_by = 'e2e' WHERE email = 'mwm-e2e-${RUN}-org+clerk_test@example.com'`)
    await a.goto(BASE + '/admin/makewithmakey', { waitUntil: 'networkidle' })
    await a.getByRole('button', { name: 'Review Review me build', exact: true }).click({ timeout: 20000 })
  })
  await a.screenshot({ path: OUT + '/admin-drawer.png' })
  await step('organizer accepts the entry', async () => {
    await a.locator('.drawer input[name="review-decision"][value="accepted"]').check()
    await a.locator('.drawer button[type="submit"]').click()
    await a.locator('.drawer').getByText('Repo check skipped in development').waitFor({ timeout: 20000 })
    const s = d1(`SELECT status, revision FROM mwm_entries WHERE project_title = 'Review me build'`)[0]
    if (s.status !== 'accepted') throw new Error('status ' + s.status)
    const log = d1(`SELECT count(*) n FROM mwm_review_log l JOIN mwm_entries e ON e.id = l.entry_id WHERE e.project_title = 'Review me build'`)[0].n
    if (log < 1) throw new Error('no review log row')
  })
  await a.screenshot({ path: OUT + '/admin-after.png' })
  await step('maker sees accepted + passport stamp', async () => {
    await p.goto(BASE + '/makewithmakey/passport', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500)
    await p.screenshot({ path: OUT + '/passport.png' })
    const t = await p.locator('main').innerText(); if (!/MWM-27-/.test(t)) throw new Error('no passport number')
    await p.locator('.stamp-status').filter({ hasText: /^Stamped$/i }).first().waitFor({ timeout: 20000 })
  })
  await step('maker signs out into the sign-in page', async () => {
    // The register page's own account check must answer signed out (its SSR shell already shows the heading).
    const checked = p.waitForResponse(async (response) => response.url().startsWith(BASE + '/api/mwm/me')
      && p.url() === BASE + '/makewithmakey/register' && (await response.json().catch(() => ({}))).signedIn === false)
    // One Promise.all: a stalled sign-out rejects into the step (and cleanup), never as an unhandled rejection.
    await Promise.all([
      checked,
      p.waitForRequest((request) => request.isNavigationRequest() && request.url() === BASE + '/makewithmakey/register'),
      p.getByRole('button', { name: /sign out/i }).first().click(),
    ])
    await p.locator('#register .register-auth[aria-busy="false"]')
      .getByRole('heading', { name: /^Sign in to (register|view your passport)$/i }).waitFor({ timeout: 20000 })
  })
  await step('signed-out passport redirects to sign-in', async () => {
    await p.goto(BASE + '/makewithmakey/passport')
    await p.waitForURL(BASE + '/makewithmakey/register', { timeout: 20000 })
  })
} finally {
  const cleanup = await Promise.allSettled([
    browser?.close().finally(cleanD1),
    ...fixtureIds.map((id) => api('/users/' + encodeURIComponent(id), { method: 'DELETE' })),
  ])
  for (const result of cleanup) {
    if (result.status === 'rejected') {
      failures++
      console.error('FAIL fixture cleanup -', result.reason.message)
    }
  }
  if (failures) process.exitCode = 1
}

function cleanD1() {
  const pp = `(SELECT id FROM mwm_participants WHERE email LIKE 'mwm-e2e-${RUN}-%')`
  d1(`DELETE FROM mwm_review_log WHERE entry_id IN (SELECT id FROM mwm_entries WHERE lead_id IN ${pp})`)
  d1(`DELETE FROM mwm_findings WHERE participant_id IN ${pp}`)
  d1(`UPDATE mwm_entries SET status='pending_review', reject_reason=NULL, revision=revision+1 WHERE lead_id IN ${pp}`)
  d1(`DELETE FROM mwm_review_log WHERE entry_id IN (SELECT id FROM mwm_entries WHERE lead_id IN ${pp})`)
  d1(`DELETE FROM mwm_entry_members WHERE participant_id IN ${pp}`); d1(`DELETE FROM mwm_upload_intents WHERE participant_id IN ${pp}`)
  d1(`DELETE FROM mwm_entries WHERE lead_id IN ${pp}`); d1(`DELETE FROM mwm_participants WHERE email LIKE 'mwm-e2e-${RUN}-%'`)
  d1(`DELETE FROM admin_users WHERE email LIKE 'mwm-e2e-${RUN}-%'`)
  console.log('cleaned up; leftover rows:', d1(`SELECT (SELECT count(*) FROM mwm_participants WHERE email LIKE 'mwm-e2e-%') + (SELECT count(*) FROM admin_users WHERE email LIKE 'mwm-e2e-%') n`)[0].n)
}
