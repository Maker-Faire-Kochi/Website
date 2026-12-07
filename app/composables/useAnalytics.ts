import { computed, ref, watch, type WatchSource } from 'vue'

/**
 * Firebase Analytics (GA4) + Performance Monitoring, ONLY after the visitor
 * says yes in ConsentBanner. Nothing from firebase/* is in the initial bundle:
 * `start()` dynamic-imports it after consent. Without apiKey/appId/measurementId
 * (or projectId) there is no banner, no Firebase, and `track()` does nothing.
 *
 * `track()` sends event names and enum-like params only: never a name, email,
 * phone or anything typed.
 */

export type Consent = 'granted' | 'denied'
export type TrackParams = Record<string, string | number | boolean>

export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
  measurementId: string
  messagingSenderId: string
  storageBucket: string
}

const KEY = 'mfk-consent'
/** Same exclusion as Clarity: the owner's dashboard and the scene lab are never measured. */
export const ANALYTICS_EXCLUDED = /^\/(admin|lab)(\/|$)/i

// Module state is only ever written in the browser (plugin, banner, handlers).
const consent = ref<Consent | null>(null)
const bannerOpen = ref(false)
let config: FirebaseWebConfig | null = null
let loading: Promise<void> | null = null
let log: ((name: string, params?: TrackParams) => void) | null = null
let collect: ((on: boolean) => void) | null = null

export function firebaseConfig(pub: { firebase?: Partial<FirebaseWebConfig> }): FirebaseWebConfig | null {
  const f = pub.firebase
  // projectId too: Firebase Installations (under Analytics and Performance) throws without it.
  if (!f?.apiKey || !f.appId || !f.measurementId || !f.projectId) return null
  return {
    apiKey: f.apiKey,
    authDomain: f.authDomain || '',
    projectId: f.projectId,
    appId: f.appId,
    measurementId: f.measurementId,
    messagingSenderId: f.messagingSenderId || '',
    storageBucket: f.storageBucket || '',
  }
}

export function readConsent(): Consent | null {
  try {
    const choice = JSON.parse(localStorage.getItem(KEY) || 'null')?.choice
    return choice === 'granted' || choice === 'denied' ? choice : null
  }
  catch {
    return null
  }
}

/** Clarity's own consent call (consentv2). Clarity loads regardless and stays cookieless until granted. */
export function clarityConsent(choice: Consent) {
  return { ad_Storage: 'denied', analytics_Storage: choice }
}

function saveData() {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
}

function canCollect() {
  return consent.value === 'granted' && !ANALYTICS_EXCLUDED.test(location.pathname)
}

function pageView() {
  if (!canCollect()) return
  // Origin + path only: a query string is never sent.
  log?.('page_view', {
    page_location: location.origin + location.pathname,
    page_path: location.pathname,
    page_title: document.title,
  })
}

function start(): Promise<void> | null {
  if (loading || collect || !config || !canCollect()) return loading
  const cfg = config
  loading = (async () => {
    const [{ initializeApp }, an] = await Promise.all([import('firebase/app'), import('firebase/analytics')])
    if (!canCollect()) return
    const supported = await an.isSupported()
    if (!canCollect()) return
    const performance = saveData() ? null : await import('firebase/performance').catch(() => null)
    if (!canCollect() || (!supported && !performance)) return
    const app = initializeApp(cfg)
    let toggleAnalytics: ((on: boolean) => void) | undefined
    if (supported && canCollect()) {
      // Defaults BEFORE initialise: analytics only, nothing for ads.
      an.setConsent({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' })
      const analytics = an.initializeAnalytics(app, {
        config: { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false },
      })
      log = (name, params) => an.logEvent(analytics, name, params)
      toggleAnalytics = (on) => {
        an.setConsent({ analytics_storage: on ? 'granted' : 'denied' })
        an.setAnalyticsCollectionEnabled(analytics, on)
      }
      collect = toggleAnalytics
    }
    if (performance && canCollect()) {
      const perf = performance.getPerformance(app)
      collect = (on) => {
        toggleAnalytics?.(on)
        perf.dataCollectionEnabled = perf.instrumentationEnabled = on
      }
    }
    pageView()
  })().catch(() => { /* analytics never breaks a page */ }).finally(() => {
    loading = null
  })
  return loading
}

/** GA's first-party cookies, cleared when consent is withdrawn. */
function clearGaCookies() {
  const parts = location.hostname.split('.')
  const domains = ['', location.hostname, parts.length > 1 ? `.${parts.slice(-2).join('.')}` : '']
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0]!.trim()
    if (!/^_ga/.test(name)) continue
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`
    }
  }
}

function applyConsent(choice: Consent | null) {
  consent.value = choice
  bannerOpen.value = choice === null && !ANALYTICS_EXCLUDED.test(location.pathname)
  ;(window as Window & { clarity?: (...a: unknown[]) => void }).clarity?.('consentv2', clarityConsent(choice ?? 'denied'))
  if (choice === 'granted') {
    if (collect) collect(true)
    else start()
  }
  else {
    collect?.(false)
    clearGaCookies()
  }
}

function decide(choice: Consent) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ choice, at: new Date().toISOString() }))
  }
  catch { /* private mode: the choice lasts this visit */ }
  applyConsent(choice)
}

/** Called by the client plugin: on first mount and after every route change. */
export function analyticsRoute(path: string, changed: boolean) {
  if (!config || ANALYTICS_EXCLUDED.test(path)) return
  if (consent.value === 'granted') {
    if (changed && log) pageView()
    if (!collect) return start()
  }
  else if (consent.value === null) bannerOpen.value = true
}

export function setupAnalytics(cfg: FirebaseWebConfig) {
  config = cfg
  consent.value = readConsent()
  window.addEventListener('storage', syncConsent)
}

function syncConsent(event: StorageEvent) {
  if ((event.key !== KEY && event.key !== null) || event.storageArea !== localStorage) return
  const choice = readConsent()
  if (choice !== consent.value) applyConsent(choice)
}

export function track(name: string, params?: TrackParams) {
  if (!log || !canCollect()) return
  try {
    log(name, params)
  }
  catch { /* analytics never breaks a form */ }
}

/** `<name>` once, on the visitor's first edit of a form (the composables cannot see focus). */
export function trackFirstEdit(source: WatchSource | object, name: string) {
  watch(source as WatchSource, () => track(name), { deep: true, once: true })
}

/** An $fetch failure as an enum, never its message. */
export function errorKind(e: unknown): string {
  const err = e as { statusCode?: number; status?: number }
  const s = err?.statusCode ?? err?.status
  if (!s) return 'network'
  if (s === 400) return 'validation'
  if (s === 429) return 'rate_limit'
  if (s === 503) return 'unavailable'
  return s >= 500 ? 'server' : 'other'
}

export function useConsent() {
  const enabled = firebaseConfig(useRuntimeConfig().public as { firebase?: Partial<FirebaseWebConfig> }) !== null
  return {
    enabled,
    consent,
    bannerOpen: computed(() => enabled && bannerOpen.value),
    decide,
    reopen: () => {
      bannerOpen.value = true
    },
  }
}
