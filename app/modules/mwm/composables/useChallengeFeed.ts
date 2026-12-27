import { onMounted, onUnmounted, watch, type Ref } from 'vue'
import { WEEK_IDS, type WindowPhase } from '~~/shared/mwm/schedule'
import type { MwmChallenge } from '~~/shared/mwm/types'
import { useMwmAccount } from './useMwmAccount'

export function useMwmWindows() {
  return useState<{ registration: WindowPhase, submissions: WindowPhase } | null>('mwm-windows', () => null)
}

function readPhase(value: string | null): WindowPhase | null {
  return value === 'upcoming' || value === 'open' || value === 'closed' ? value : null
}

export function scheduleRefreshAt(headers: Headers) {
  const delay = Number(headers.get('X-Mwm-Refresh-In'))
  const cacheAge = Number(headers.get('Age') ?? '0') * 1000
  return delay > 0 ? Date.now() + delay - cacheAge + 100 : null
}

export function useScheduledRefresh(at: Ref<number | null>, update: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopTiming: (() => void) | undefined
  let disposed = false
  // Wait until Nuxt stops serving the SSR payload to refresh calls.
  onNuxtReady(() => { if (!disposed) update() })
  onMounted(() => {
    stopTiming = watch(at, (next) => {
      clearTimeout(timer)
      if (next !== null) timer = setTimeout(update, Math.max(100, Math.min(next - Date.now(), 2_147_483_647)))
    }, { immediate: true })
    window.addEventListener('focus', update)
  })
  onUnmounted(() => {
    disposed = true
    stopTiming?.()
    clearTimeout(timer)
    window.removeEventListener('focus', update)
  })
}

/**
 * The public challenge feed. Its X-Mwm-Open-Weeks header is the server's own
 * clock, so the submit form only offers weeks the entry route will accept.
 * Used by the challenges section and by /makewithmakey/submit.
 */
export function useChallengeFeed({ lazy, timeout }: { lazy?: boolean, timeout?: number } = {}) {
  const { openWeeks } = useMwmAccount()
  const windows = useMwmWindows()
  const refreshAt = useState<number | null>('mwm-window-refresh-at', () => null)
  const sprint = useMwmSprint()
  const { load: loadSprint } = useMwmSprintLoader()
  const feed = useFetch<MwmChallenge[]>('/api/mwm/challenges', {
    key: 'mwm-challenges',
    credentials: 'omit',
    cache: 'no-cache',
    lazy,
    timeout,
    onResponse({ response }) {
      if (!response.ok) return
      const registration = readPhase(response.headers.get('X-Mwm-Registration-Phase'))
      const submissions = readPhase(response.headers.get('X-Mwm-Submission-Phase'))
      const open = response.headers.get('X-Mwm-Open-Weeks')
      if (!registration || !submissions || open === null) return
      const ids = open.split(',')
      openWeeks.value = WEEK_IDS.filter(id => ids.includes(String(id)))
      windows.value = { registration, submissions }
      if (import.meta.client) {
        refreshAt.value = scheduleRefreshAt(response.headers)
        // A week opened while the page was up: fetch its name for the rest of the page.
        if (sprint.value.weeks.some(week => !week.opens && ids.includes(String(week.id)))) void loadSprint()
      }
    },
  })

  useScheduledRefresh(refreshAt, () => {
    void feed.refresh({ dedupe: 'defer' })
  })
  return feed
}
