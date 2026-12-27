import { computed } from 'vue'
import { DEFAULT_SPRINT, toSprint, type Sprint, type SprintInfo } from '~~/shared/mwm/schedule'

/** Filled by `plugins/mwm-sprint.ts` from D1; null only while that is loading or unavailable. */
const useSprintState = () => useState<SprintInfo | null>('mwm-sprint', () => null)

/** The public schedule: an unopened week is "To be revealed", with no date. Organizers edit it at /admin/challenges. */
export function useMwmSprint() {
  const state = useSprintState()
  return computed<Sprint>(() => state.value ? toSprint(state.value) : DEFAULT_SPRINT)
}
export function useMwmWeeks() {
  const sprint = useMwmSprint()
  return computed(() => sprint.value.weeks)
}

/** Reads the schedule again, for a week that opened while the page was open. On failure the page keeps what it has. */
export function useMwmSprintLoader() {
  const state = useSprintState()
  const get = (import.meta.server ? useRequestFetch() : $fetch) as (url: string) => Promise<unknown>
  return {
    loaded: () => state.value !== null,
    load: async () => {
      try { state.value = await get(import.meta.client && state.value ? '/api/mwm/sprint?fresh=1' : '/api/mwm/sprint') as SprintInfo } catch { /* keep it */ }
    },
  }
}
