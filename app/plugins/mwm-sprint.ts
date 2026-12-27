import { useMwmSprintLoader } from '~/composables/useMwmSprint'

/**
 * The sprint schedule, once per document: the server puts it in the payload, so the first client render matches.
 * Pages without SSR (/admin), or a server read that failed, fetch it after the page is ready.
 */
export default defineNuxtPlugin({
  name: 'mwm-sprint',
  async setup() {
    const { loaded, load } = useMwmSprintLoader()
    if (import.meta.server) await load()
    else if (!loaded()) onNuxtReady(load)
  },
})
