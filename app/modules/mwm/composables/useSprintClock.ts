import { inject, onMounted, onUnmounted, provide, shallowRef, type InjectionKey, type ShallowRef } from 'vue'

/**
 * One clock for the whole page. Both refs are null on the server and on the
 * client's first render, so everything time-dependent renders its neutral SSR
 * text first and only changes after mount: no hydration mismatch.
 *
 * `tick` moves every second (the hero countdown only); `now` moves once a
 * minute (statuses, highlights), so the rest of the page does not re-render
 * every second. Every deadline falls on a minute boundary.
 */
interface SprintClock {
  tick: ShallowRef<Date | null>
  now: ShallowRef<Date | null>
}

const KEY: InjectionKey<SprintClock> = Symbol('mwm-clock')

export function provideSprintClock(): SprintClock {
  const tick = shallowRef<Date | null>(null)
  const now = shallowRef<Date | null>(null)
  let timer: ReturnType<typeof setInterval> | null = null

  function update() {
    const d = new Date()
    tick.value = d
    if (!now.value || Math.floor(d.getTime() / 60000) !== Math.floor(now.value.getTime() / 60000)) now.value = d
  }

  function start() {
    update()
    timer ??= setInterval(update, 1000)
  }
  function stop() {
    if (timer) clearInterval(timer)
    timer = null
  }
  // A hidden tab has nothing to show: stop ticking, and catch up the moment it is seen again.
  function onVisibility() {
    if (document.hidden) stop()
    else start()
  }

  onMounted(() => {
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
  })
  onUnmounted(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
  })

  const clock = { tick, now }
  provide(KEY, clock)
  return clock
}

export function useSprintClock(): SprintClock {
  const clock = inject(KEY, null)
  if (!clock) throw new Error('useSprintClock() needs provideSprintClock() in MwmPage')
  return clock
}
