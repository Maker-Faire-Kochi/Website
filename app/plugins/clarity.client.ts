import { isMwmPath } from '~/utils/mwmPath'
import { ANALYTICS_EXCLUDED, clarityConsent, readConsent } from '../composables/useAnalytics'

type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[][] }

/** Optional analytics, loaded after the page is interactive without an SDK bundle. */
export default defineNuxtPlugin((nuxtApp) => {
  if (isMwmPath(window.location.pathname)) return
  const projectId = String(useRuntimeConfig().public.clarityProjectId || '').trim()
  if (import.meta.dev || !/^[a-z0-9]+$/i.test(projectId)) return

  const excluded = () => ANALYTICS_EXCLUDED.test(location.pathname)
  if (excluded()) return

  function load() {
    if (excluded() || document.getElementById('microsoft-clarity')) return
    const win = window as Window & { clarity?: ClarityQueue }
    win.clarity ||= Object.assign((...args: unknown[]) => {
      (win.clarity!.q ||= []).push(args)
    }, { q: [] as unknown[][] })
    // A choice made in ConsentBanner on an earlier visit (the banner passes a new one itself).
    const choice = readConsent()
    if (choice) win.clarity('consentv2', clarityConsent(choice))
    const script = document.createElement('script')
    script.id = 'microsoft-clarity'
    script.async = true
    script.src = `https://www.clarity.ms/tag/${projectId}`
    document.head.appendChild(script)
  }

  nuxtApp.hook('app:mounted', () => {
    setTimeout(() => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 2000 })
      else load()
    }, 1000)
  })
})
