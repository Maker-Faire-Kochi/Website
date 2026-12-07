import { isMwmPath } from '../utils/mwmPath'
import { ANALYTICS_EXCLUDED } from '../composables/useAnalytics'

export default defineNuxtPlugin(() => {
  const isolated = isMwmPath(window.location.pathname)
  const excluded = ANALYTICS_EXCLUDED.test(window.location.pathname)
  // Global middleware runs before the target page's auth middleware and its requests.
  addRouteMiddleware((to) => {
    if (isMwmPath(to.path) === isolated && ANALYTICS_EXCLUDED.test(to.path) === excluded) return
    window.location.assign(to.fullPath)
    return false
  })
})
