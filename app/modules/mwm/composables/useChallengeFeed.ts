import { WEEKS } from '~~/shared/mwm/schedule'
import type { MwmChallenge } from '~~/shared/mwm/types'
import { useMwmAccount } from './useMwmAccount'

/**
 * The public challenge feed. Its X-Mwm-Open-Weeks header is the server's own
 * clock, so the submit form only offers weeks the entry route will accept.
 * Used by the challenges section and by /makewithmakey/submit.
 */
export function useChallengeFeed() {
  const { openWeeks } = useMwmAccount()
  return useFetch<MwmChallenge[]>('/api/mwm/challenges', {
    key: 'mwm-challenges',
    credentials: 'omit',
    cache: 'no-cache',
    onResponse({ response }) {
      if (!response.ok) return
      const ids = response.headers.get('X-Mwm-Open-Weeks')?.split(',') ?? []
      openWeeks.value = WEEKS.filter(({ id }) => ids.includes(String(id))).map(({ id }) => id)
    },
  })
}
