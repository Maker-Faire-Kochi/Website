import { isMwmPath } from '~/utils/mwmPath'
import { analyticsRoute, firebaseConfig, setupAnalytics } from '~/composables/useAnalytics'

/**
 * Consent-gated Firebase. This file is tiny on purpose: firebase/* is only
 * dynamic-imported (useAnalytics `start()`) once the visitor has said yes.
 * page_view is sent by hand on each path change (GA4 config send_page_view: false).
 */
export default defineNuxtPlugin((nuxtApp) => {
  if (isMwmPath(window.location.pathname)) return
  const cfg = firebaseConfig(useRuntimeConfig().public as never)
  if (!cfg) return
  setupAnalytics(cfg)
  const router = useRouter()
  let mounted = false

  nuxtApp.hook('app:mounted', () => {
    const go = () => {
      mounted = true
      analyticsRoute(router.currentRoute.value.path, false)
    }
    if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 3000 })
    else setTimeout(go, 1500)
  })

  // A path change counts once the new page has rendered and written its title
  // (Nuxt holds head updates until page:finish; unhead then renders on a timeout).
  let pending: string | null = null
  router.afterEach((to, from) => {
    if (mounted && to.path !== from.path) pending = to.path
  })
  nuxtApp.hook('page:finish', () => {
    const path = pending
    pending = null
    if (path) setTimeout(() => analyticsRoute(path, true), 50)
  })
})
