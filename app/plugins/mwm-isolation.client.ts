import { isMwmLanding, isMwmPath } from '../utils/mwmPath'
import { ANALYTICS_EXCLUDED } from '../composables/useAnalytics'

/**
 * The sprint (`/makewithmakey/**`) and admin/lab pages are separate documents from the rest of the
 * site, so trackers never survive across the boundary. Crossing it is a full page load. So is entering or
 * leaving the sprint landing, whose styles and script own their document.
 *
 * UX: the old page shows a loading bar (`html[data-leaving]`, styled in app.vue) from the click until
 * the next document paints, so the order is always "loading, then the new page". Before this, the
 * router's own bar started, the navigation was cancelled, the bar finished and the old page sat idle
 * until the new one arrived (loading, back to the old page, then the new page).
 */
export default defineNuxtPlugin(() => {
  const isolated = isMwmPath(window.location.pathname)
  const excluded = ANALYTICS_EXCLUDED.test(window.location.pathname)
  const landing = isMwmLanding(window.location.pathname)
  const crosses = (path: string) => isMwmPath(path) !== isolated || ANALYTICS_EXCLUDED.test(path) !== excluded
    || isMwmLanding(path) !== landing

  function leave(url: string) {
    document.documentElement.dataset.leaving = 'true'
    window.location.assign(url)
  }

  // A link that crosses the boundary: a native navigation straight away, before the router starts one.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return
    const url = new URL(link.href, window.location.href)
    if (url.origin !== window.location.origin || !crosses(url.pathname)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    leave(url.href)
  }, { capture: true })

  // A plain <a> that crosses, or any full load: show the bar while the browser fetches the next page.
  window.addEventListener('beforeunload', () => { document.documentElement.dataset.leaving = 'true' })
  // Back/forward cache restores this page as it was: take the bar off again.
  window.addEventListener('pageshow', (event) => { if (event.persisted) delete document.documentElement.dataset.leaving })

  // Programmatic navigation (router.push, Clerk redirects): runs before the page's own middleware.
  addRouteMiddleware((to) => {
    if (!crosses(to.path)) return
    leave(to.fullPath)
    return abortNavigation()
  })
})
