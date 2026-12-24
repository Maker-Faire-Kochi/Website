import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createRenderer, nextTick, shallowRef } from 'vue'

const moduleUrl = (source: string) => `data:text/javascript,${encodeURIComponent(source)}`

export async function testMwmRuntime(assert: (condition: boolean, message: string) => void) {
  const installed = shallowRef<{ loaded: boolean } | null>(null)
  const calls: string[] = []
  let block: { name: string, reached: () => void, resume: Promise<void> } | undefined
  const perf = { dataCollectionEnabled: true, instrumentationEnabled: true }
  const g = globalThis as unknown as Record<string, unknown>
  g.mwmTest = {
    installed, calls, perf,
    async pause(name: string) {
      if (name !== block?.name) return
      block.reached()
      await block.resume
    },
  }
  const modules: Record<string, string> = {
    '@clerk/vue': `export const clerkPlugin = {}; export const useClerk = () => globalThis.mwmTest.installed`,
    'firebase/app': `await globalThis.mwmTest.pause('imports'); export const initializeApp = () => ({})`,
    'firebase/analytics': `
      const { calls, pause } = globalThis.mwmTest
      export async function isSupported() { await pause('support'); return true }
      export const setConsent = () => {}
      export const setAnalyticsCollectionEnabled = (_, on) => calls.push(on ? 'enabled' : 'disabled')
      export const initializeAnalytics = () => calls.push('analytics')
      export const logEvent = (_, name) => calls.push(name)`,
    'firebase/performance': `
      const { calls, pause, perf } = globalThis.mwmTest
      await pause('performance')
      export const getPerformance = () => { calls.push('performance'); return perf }`,
  }
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === '~/utils/mwmPath') return next(new URL('../app/utils/mwmPath.ts', import.meta.url).href, context)
      if (specifier === '~/composables/useClerkLazy') return next(new URL('../app/composables/useClerkLazy.ts', import.meta.url).href, context)
      if (specifier === '~/modules/admin/composables/useAdminAuth') return next(new URL('../app/modules/admin/composables/useAdminAuth.ts', import.meta.url).href, context)
      return modules[specifier] ? { url: moduleUrl(modules[specifier]), shortCircuit: true } : next(specifier, context)
    },
  })
  const realTimeout = globalThis.setTimeout
  try {
    const path = { pathname: '/', origin: 'https://example.com', hostname: 'example.com' }
    g.location = path
    const browser = new EventTarget()
    g.window = browser
    g.document = { cookie: '', title: 'Test' }
    let stored: string | null = null
    let writes = 0
    const storage = { getItem: () => stored, setItem: (_: string, value: string) => { stored = value; writes++ } }
    g.localStorage = storage
    const notify = (key: string | null, storageArea: object = storage) =>
      browser.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea, newValue: stored }))
    const config = { apiKey: 'test', appId: 'test', projectId: 'test', measurementId: 'test' }
    g.useRuntimeConfig = () => ({ public: { firebase: config, clerk: { publishableKey: 'test' } } })
    const { setupAnalytics, firebaseConfig, analyticsRoute, useConsent } = await import('../app/composables/useAnalytics')
    const { decide } = useConsent()
    for (const name of ['imports', 'support', 'performance']) {
      stored = '{"choice":"granted"}'
      const reached = Promise.withResolvers<void>()
      const resume = Promise.withResolvers<void>()
      block = { name, reached: reached.resolve, resume: resume.promise }
      setupAnalytics(firebaseConfig({ firebase: config })!)
      const started = analyticsRoute('/', false)
      await Promise.race([reached.promise, Promise.resolve(started).then(() => { throw new Error(`No ${name} wait`) })])
      if (name === 'performance') {
        stored = '{"choice":"denied"}'
        notify('mfk-consent')
      } else decide('denied')
      resume.resolve()
      await started
      assert(calls.length === 0, `withdrawing consent during Firebase ${name} prevents both collectors and page_view`)
    }
    block = undefined
    stored = '{"choice":"granted"}'
    setupAnalytics(firebaseConfig({ firebase: config })!)
    await analyticsRoute('/', false)
    assert(calls.join(',') === 'analytics,performance,page_view', 'granting consent again starts Firebase once')
    const localWrites = writes
    stored = '{"choice":"denied"}'
    notify('unrelated')
    notify('mfk-consent', {})
    assert(perf.dataCollectionEnabled, 'unrelated keys and session storage leave consent alone')
    notify('mfk-consent')
    assert(calls.at(-1) === 'disabled' && !perf.dataCollectionEnabled && !perf.instrumentationEnabled && writes === localWrites,
      'withdrawing consent in another tab stops both collectors without rewriting storage')
    stored = '{"choice":"granted"}'
    notify('mfk-consent')
    assert(calls.at(-1) === 'enabled' && perf.dataCollectionEnabled && perf.instrumentationEnabled && writes === localWrites,
      'granting consent in another tab resumes both collectors without rewriting storage')
    stored = null
    notify(null)
    assert(calls.at(-1) === 'disabled' && useConsent().consent.value === null && useConsent().bannerOpen.value
      && writes === localWrites, 'clearing local storage withdraws consent in other tabs')

    const navigations: string[] = []
    let guard: (to: { path: string, fullPath: string }) => unknown = () => undefined
    let onClick: (event: object) => void = () => undefined
    const dataset: Record<string, string> = {}
    const savedDocument = g.document
    g.window = { location: { ...path, origin: 'https://makerfaire.in', href: 'https://makerfaire.in/', assign: (to: string) => navigations.push(to) }, addEventListener() {} }
    g.document = { documentElement: { dataset }, addEventListener: (type: string, fn: typeof onClick) => { if (type === 'click') onClick = fn } }
    g.defineNuxtPlugin = (plugin: unknown) => plugin
    g.abortNavigation = () => false
    g.addRouteMiddleware = (callback: typeof guard) => { guard = callback }
    const { default: isolate } = await import('../app/plugins/mwm-isolation.client')
    ;(isolate as () => void)()
    for (const path of ['/admin/login', '/Lab/workshop', '/makewithmakey/passport']) {
      const fullPath = `${path}?test=1#anchor`
      assert(guard({ path, fullPath }) === false && navigations.at(-1) === fullPath, `${path} requires a fresh document`)
    }
    assert(dataset.leaving === 'true', 'leaving for a fresh document shows the loading bar')
    assert(guard({ path: '/volunteer', fullPath: '/volunteer' }) === undefined, 'public pages keep client navigation')
    const click = (href: string, extra: object = {}) => {
      const event = { button: 0, defaultPrevented: false, prevented: false, stopped: false, ...extra,
        target: { closest: () => ({ href, target: '', hasAttribute: () => false }) },
        preventDefault() { this.prevented = true }, stopImmediatePropagation() { this.stopped = true } }
      onClick(event)
      return event
    }
    const crossing = click('https://makerfaire.in/makewithmakey/events')
    assert(crossing.prevented && crossing.stopped && navigations.at(-1) === 'https://makerfaire.in/makewithmakey/events',
      'a link into the sprint navigates natively on the click, before the router starts')
    assert(!click('https://makerfaire.in/volunteer').prevented && !click('https://makerfaire.in/makewithmakey', { metaKey: true }).prevented
      && !click('https://example.com/makewithmakey').prevented, 'same-side, modified and external clicks are left alone')
    // On a sprint page, the landing is still another document: its styles own the page.
    Object.assign((g.window as { location: object }).location, { pathname: '/makewithmakey/guide', href: 'https://makerfaire.in/makewithmakey/guide' })
    ;(isolate as () => void)()
    assert(click('https://makerfaire.in/makewithmakey').prevented && click('https://makerfaire.in/makewithmakey/#faq').prevented
      && !click('https://makerfaire.in/makewithmakey/events').prevented, 'the landing opens in a fresh document from the other sprint pages, which share theirs')
    g.document = savedDocument
    const { default: resetScroll } = await import('../app/plugins/scroll-top.client')
    const replaced: string[] = []
    Object.assign(g.window as object, { scrollTo() {} })
    g.history = { replaceState: (_: unknown, __: string, url: string) => replaced.push(url) }
    for (const pathname of ['/admin/login', '/admin/sign-up/', '/makewithmakey/passport', '/volunteer']) {
      g.location = { pathname, hash: '#/verify-email-address', search: '' }
      resetScroll({ hook() {} } as Parameters<typeof resetScroll>[0])
    }
    assert(replaced.join(',') === '/volunteer', 'scroll reset preserves Clerk and sprint hashes')

    let installs = 0
    g.useNuxtApp = () => ({ vueApp: { use: () => { installs++ }, runWithContext: (fn: () => unknown) => fn() } })
    g.useRouter = () => ({})
    const { useClerkLazy } = await import('../app/composables/useClerkLazy')
    const { load } = useClerkLazy()
    globalThis.setTimeout = ((fn: () => void, delay: number) => {
      return realTimeout(fn, delay === 20_000 ? 0 : delay)
    }) as typeof setTimeout
    const first = load()
    assert(load() === first, 'concurrent Clerk callers share the readiness wait')
    assert(await first === null, 'slow Clerk load releases callers on timeout')
    globalThis.setTimeout = realTimeout
    const retry = load()
    const ready = { loaded: true }
    installed.value = ready
    assert(await retry === ready && installs === 1, 'retry observes the installed Clerk instance without reinstalling')
    await testAdminAccount(g, ready, assert)
  } finally {
    globalThis.setTimeout = realTimeout
    hook.deregister()
  }

  const migration = new URL('./migrate-supabase-to-d1.mjs', import.meta.url)
  const dir = mkdtempSync(join(tmpdir(), 'mwm-migration-test-'))
  try {
    const paths = new Set<string>()
    for (const [ids, status] of [[['source-a', 'later'], 1], [['source-a', 'source-b', 'later'], 0]] as const) {
      const mock = moduleUrl(`
        import fs from 'node:fs'
        import child from 'node:child_process'
        import { syncBuiltinESMExports } from 'node:module'
        const ids = ${JSON.stringify(ids)}
        const read = fs.readFileSync
        fs.readFileSync = (path, ...args) => path === 'fixture' ? JSON.stringify(['source-a','source-b'].map(id =>
          ({ id, created_at: '2026-12-06', name: 'Private fixture' }))) : read(path, ...args)
        child.execFileSync = (_, args) => JSON.stringify([{ success: true, results:
          args.includes('SELECT id FROM interest_responses') ? ids.map(id => ({ id })) : [{ n: 2 }] }])
        syncBuiltinESMExports()
      `)
      const result = spawnSync(process.execPath, ['--import', mock, migration.pathname, '--apply', '--from-json', 'fixture'],
        { encoding: 'utf8', env: { ...process.env, TMPDIR: dir }, timeout: 5000 })
      const output = result.stdout + result.stderr
      assert(result.status === status && output.includes(status ? '1 source row(s) missing' : 'All source IDs are present.')
        && !/source-a|source-b|Private fixture/.test(output), status ? 'equal totals cannot hide a missing migration ID'
          : 'post-cutover rows are compatible with a complete migration')
      const out = result.stdout.match(/; wrote (.+)$/m)?.[1]
      assert(!!out && !paths.has(out) && dirname(dirname(out)) === dir &&
        (statSync(dirname(out)).mode & 0o777) === 0o700 && (statSync(out).mode & 0o777) === 0o600,
      'each migration prints a fresh path with a private directory and SQL file')
      if (out) paths.add(out)
    }
    const before = readdirSync(dir).length
    for (const mismatch of [false, true]) {
      const mock = moduleUrl(`
        import child from 'node:child_process'
        import { syncBuiltinESMExports } from 'node:module'
        const row = { id: 'source-a', status: 'private-source-status' }
        globalThis.fetch = async url => {
          if (new URL(url).searchParams.get('select') !== 'id,status') throw new Error('Unexpected projection')
          return Response.json([row, { ...row, id: 'source-b' }])
        }
        child.execFileSync = (_, args) => {
          if (!args.includes('--remote') || args.at(-1) !== 'SELECT id, status FROM interest_responses') throw new Error('Unexpected D1 command')
          const rows = ${mismatch} ? [{ ...row, status: 'private-d1-status' }] : [row, { ...row, id: 'source-b' }]
          return JSON.stringify([{ success: true, results: [...rows, { ...row, id: 'd1-only' }] }])
        }
        syncBuiltinESMExports()
      `)
      const result = spawnSync(process.execPath, ['--import', mock, migration.pathname, '--reconcile', '--remote'], {
        encoding: 'utf8', timeout: 5000, env: {
          ...process.env, TMPDIR: dir, NUXT_PUBLIC_SUPABASE_URL: 'https://example.test', NUXT_SUPABASE_SERVICE_ROLE_KEY: 'fixture',
        },
      })
      const output = result.stdout + result.stderr
      const count = Number(mismatch)
      assert(result.status === count && output.includes(`${count} missing, ${count} status mismatch(es), 1 D1-only row(s)`)
        && !/source-[ab]|private-|d1-only|wrote /.test(output) && readdirSync(dir).length === before,
      mismatch ? 'reconciliation detects stale statuses and missing IDs without exposing rows or writing' : 'reconciliation accepts matching statuses and later D1 rows')
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }

  for (const failAt of ['second fixture', 'Chrome']) {
    const mock = moduleUrl(`
      import { registerHooks } from 'node:module'
      let created = 0
      globalThis.fetch = async (url, options) => {
        if (options.method === 'DELETE') {
          console.log('deleted', new URL(url).pathname.split('/').at(-1))
          return Response.json({ deleted: true })
        }
        created++
        if (${failAt === 'second fixture'} && created === 2) return new Response(null, { status: 500 })
        return Response.json({ id: 'fixture-' + created })
      }
      const chrome = 'export const chromium = { launch() { throw new Error("Chrome failed") } }'
      registerHooks({ resolve(specifier, context, next) {
        return specifier === 'playwright-core' ? { url: 'data:text/javascript,' + encodeURIComponent(chrome), shortCircuit: true } : next(specifier, context)
      } })
    `)
    const e2e = new URL('./check-mwm-e2e.mjs', import.meta.url)
    const result = spawnSync(process.execPath, ['--import', mock, e2e.pathname], { encoding: 'utf8', timeout: 5000 })
    assert(result.status === 1 && result.stdout.includes('deleted fixture-1')
      && result.stdout.includes('deleted fixture-2') === (failAt === 'Chrome'), `Clerk teardown deletes every created fixture after ${failAt} fails`)
  }
}

async function testAdminAccount(g: Record<string, unknown>, readyClerk: object, assert: (condition: boolean, message: string) => void) {
  const user = (id: string) => ({ id })
  let listener = (_: { user: ReturnType<typeof user> | null }) => {}
  let signedOut = 0
  const clerk = Object.assign(readyClerk, {
    user: user('a'),
    session: { getToken: async () => null },
    addListener: (fn: typeof listener) => { listener = fn },
    signOut: async () => { signedOut++ },
  })
  const switchTo = (id: string) => { clerk.user = user(id); listener({ user: clerk.user }) }
  const navigations: unknown[] = []
  g.navigateTo = (to: unknown) => { navigations.push(to) }
  const organizer = (userId: string) => ({ userId, organizer: true, email: '', isOwner: true, requested: true })
  function check() {
    const started = Promise.withResolvers<void>()
    const reply = Promise.withResolvers<ReturnType<typeof organizer>>()
    g.$fetch = () => { started.resolve(); return reply.promise }
    return { started: started.promise, respond: reply.resolve }
  }

  const { useAdminAuth } = await import('../app/modules/admin/composables/useAdminAuth')
  const { useAdminPage } = await import('../app/modules/admin/composables/useAdminPage')
  const auth = useAdminAuth()
  const first = check()
  const refresh = auth.refresh()
  await first.started
  first.respond(organizer('a'))
  await refresh

  const noop = () => {}
  const node = () => ({})
  const renderer = createRenderer({
    createElement: node, createText: node, createComment: node, insert: noop, remove: noop, patchProp: noop,
    setText: noop, setElementText: noop, parentNode: () => null, nextSibling: () => null,
  })
  const oldLoad = Promise.withResolvers<void>()
  let rows = ''
  let loads = 0
  let request: () => AbortSignal | undefined = () => undefined
  const page = renderer.createApp({ setup() {
    request = useAdminPage(auth, '/admin', () => { rows = '' }, async () => {
      const signal = request()
      if (!signal) return
      if (++loads === 1) {
        rows = 'first organizer'
        await oldLoad.promise
        if (!signal.aborted) rows = 'late private rows'
      } else {
        rows = 'authorized again'
      }
    })
    return () => null
  } })
  page.mount(node())
  assert(rows === 'first organizer' && !!request(), 'the admin page loads after initial authorization')

  const staleAuth = check()
  const oldRefresh = auth.refresh()
  await staleAuth.started
  const nextAuth = check()
  switchTo('b')
  assert(auth.userId.value === 'b' && auth.signedIn.value && !rows && !request(), 'a signed-in account switch clears rows and blocks exports synchronously')
  await nextAuth.started
  staleAuth.respond(organizer('a'))
  await oldRefresh
  oldLoad.resolve()
  await nextTick()
  assert(!rows && !request() && !auth.ready.value, 'late rows and authorization from the previous organizer are discarded')

  nextAuth.respond(organizer('a'))
  await nextTick()
  await nextTick()
  assert(!rows && loads === 1 && !auth.isOwner.value && navigations.length === 1, 'a session response for the wrong account leaves admin locked')

  const returnAuth = check()
  switchTo('a')
  await returnAuth.started
  returnAuth.respond(organizer('a'))
  await nextTick()
  await nextTick()
  assert(rows === 'authorized again' && Number(loads) === 2, 'returning to an authorized account starts a fresh load')
  page.unmount()

  g.defineNuxtRouteMiddleware = (fn: unknown) => fn
  const { default: guest } = await import('../app/middleware/admin-guest')
  const loginAuth = check()
  const login = guest({ query: { signout: '1' } } as Parameters<typeof guest>[0], {} as Parameters<typeof guest>[1])
  await loginAuth.started
  loginAuth.respond(organizer('a'))
  await login
  assert(signedOut === 0 && navigations.at(-1) === '/admin', 'a signout query follows ordinary organizer login navigation')
}
