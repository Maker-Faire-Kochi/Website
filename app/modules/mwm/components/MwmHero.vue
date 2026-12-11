<script setup lang="ts">
import { EVENT } from '~/composables/useCountdown'
import { mwmKeepOut, type ScreenRect } from '~/three/core/signal'
import { SPRINT_DATES, TOP_PRIZE, WEEKS } from '~~/shared/mwm/schedule'
import { BUILDATHON } from '~~/shared/mwm/types'
import { challengeCountWord, CHALLENGES, phaseLine } from '../composables/phase'
import { useSprintClock } from '../composables/useSprintClock'
import MwmHeroCountdown from './MwmHeroCountdown.vue'

// The phase line moves on the minute clock (every deadline falls on a minute); only the
// countdown figures tick each second, inside their own component.
const { now } = useSprintClock()
const cities = BUILDATHON.filter((b) => b.value !== 'online').map((b) => b.label).join(' and ')
const firstDrop = WEEKS.find((w) => w.id === 1)!
const neutral = `${challengeCountWord} challenges, one a week, from ${firstDrop.opensLabel}`
const line = computed(() => (now.value ? phaseLine(now.value) : null))

// The poster is part of the server-rendered page, including on Save-Data connections.
useState('hero-save-data', () => useRequestHeaders(['save-data'])['save-data'] === 'on')
const { mounted, view, toggle } = useMotion()
const slot = ref<{ action: (name: string) => string | null } | null>(null)
const playable = ref(false)
const unavailable = ref(false)
const preparing = ref(false)
const status = ref('')
let loadingTimer: ReturnType<typeof setTimeout>

const workbenchMode = computed(() => {
  if (playable.value) return view.value === 'paused' ? 'Paused' : 'Interactive'
  return preparing.value && !unavailable.value && view.value === 'running' ? 'Loading 3D…' : 'Illustration'
})

onMounted(() => {
  preparing.value = true
  loadingTimer = setTimeout(() => { preparing.value = false }, 6000)
})
onBeforeUnmount(() => clearTimeout(loadingTimer))

function setPlayable(value: boolean) {
  playable.value = value
  preparing.value = false
}

/**
 * Laptops and up (IMMERSIVE): Makey's workshop fills the hero edge to edge behind the copy. The
 * scene frames its subject for the focus box right of the copy column (FOCUS, fit() in stage.ts)
 * and starts the booth wall at the box's left edge, so the copy always sits on plain yellow; the
 * copy column is sized to end left of the box. The copy is also published as keep-out rects
 * (mwmKeepOut, fractions of the slot): hero.ts turns them into walls on the floor, so Makey and
 * the parts never pass under the words even if the column grows into the box. Below that (phones,
 * tablets, short screens) the scene stacks under the copy, sized to the screen, with no box and
 * nothing to keep out.
 */
const IMMERSIVE = '(min-width: 56.25rem) and (min-height: 35rem)'
const FOCUS = '0.44 1 0 1'
const immersive = ref(false)
const stage = ref<HTMLElement | null>(null)
let mq: MediaQueryList | null = null
let ro: ResizeObserver | null = null
let measureRaf = 0

const near = (a: ScreenRect[], b: ScreenRect[]) => a.length === b.length && a.every((r, i) => {
  const o = b[i]!
  return Math.abs(r.x0 - o.x0) < 0.002 && Math.abs(r.x1 - o.x1) < 0.002 && Math.abs(r.y0 - o.y0) < 0.002 && Math.abs(r.y1 - o.y1) < 0.002
})

function measure() {
  measureRaf = 0
  immersive.value = Boolean(mq?.matches)
  const s = stage.value?.getBoundingClientRect()
  const rects: ScreenRect[] = []
  if (s && s.width > 0 && s.height > 0 && immersive.value) {
    for (const el of stage.value!.querySelectorAll<HTMLElement>('[data-mwm-keep-out]')) {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) continue
      rects.push({ x0: (r.left - s.left) / s.width, x1: (r.right - s.left) / s.width, y0: (r.top - s.top) / s.height, y1: (r.bottom - s.top) / s.height })
    }
  }
  if (import.meta.dev) (window as any).__mwmKeepOut = mwmKeepOut
  if (near(rects, mwmKeepOut.rects)) return
  mwmKeepOut.rects = rects
  mwmKeepOut.version++
}

function scheduleMeasure() {
  if (!measureRaf) measureRaf = requestAnimationFrame(measure)
}

onMounted(() => {
  mq = window.matchMedia(IMMERSIVE)
  measure()
  mq.addEventListener('change', scheduleMeasure)
  window.addEventListener('resize', scheduleMeasure, { passive: true })
  document.fonts?.addEventListener('loadingdone', scheduleMeasure)
  document.fonts?.ready.then(scheduleMeasure)
  ro = new ResizeObserver(scheduleMeasure)
  for (const el of stage.value?.querySelectorAll('[data-mwm-keep-out]') ?? []) ro.observe(el)
  if (stage.value) ro.observe(stage.value)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(measureRaf)
  mq?.removeEventListener('change', scheduleMeasure)
  window.removeEventListener('resize', scheduleMeasure)
  document.fonts?.removeEventListener('loadingdone', scheduleMeasure)
  ro?.disconnect()
  mwmKeepOut.rects = []
  mwmKeepOut.version++
})
</script>

<template>
  <section id="top" class="field field-yellow hero" aria-labelledby="mwm-title">
    <div ref="stage" class="hero-stage">
      <div class="wrap hero-grid">
        <div class="hero-in" data-mwm-keep-out data-scene-ignore>
          <p class="label hero-dates">{{ SPRINT_DATES }}</p>
          <h1 id="mwm-title" class="display hero-title"><span>Make with</span> <span>Makey</span></h1>
          <p class="lede hero-pitch">
            A free four-week online build sprint with one real-world problem a week. Build it, document it in the open,
            and <a href="#swag" class="hero-mark">earn real swag for every accepted build: a sticker, a button badge, a PCB badge and a T&#8209;shirt</a>.
            <a href="#swag" class="hero-mark hero-mark-top">Top projects win a {{ TOP_PRIZE.reward }}.</a>
            The best builds are shown at Maker Faire Kochi,
            <span class="nowrap"><time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time></span>.
          </p>
          <div class="hero-keys">
            <NuxtLink to="/makewithmakey/register" class="key key-red hero-key">Register <span aria-hidden="true">↗</span></NuxtLink>
            <NuxtLink to="/makewithmakey/submit" class="key hero-key">Submit a build <span aria-hidden="true">↗</span></NuxtLink>
            <NuxtLink to="/makewithmakey/events" class="key hero-key">Find an event <span aria-hidden="true">↗</span></NuxtLink>
          </div>
          <p class="hero-host">No event in your district? <NuxtLink to="/makewithmakey/events/request">Host one</NuxtLink></p>
        </div>
      </div>

      <!-- Laptops and up: the workshop fills the hero edge to edge, framed for the focus box right
           of the copy. Below that it stacks under the copy, full width and sized to the screen.
           The 768 poster is the phone drawing, so no sizes hint: the wide posters assume 100vw. -->
      <ThreeSceneSlot
        ref="slot"
        scene="mwm-hero"
        poster="/img/scenes/mwm-hero"
        poster-version="workshop"
        phone-media="(max-width: 46rem)"
        poster-position="72% 50%"
        :data-focus="immersive ? FOCUS : undefined"
        input-host=".hero-stage"
        class="hero-art"
        aria-hidden="true"
        priority
        @playable="setPlayable"
        @unavailable="unavailable = true"
      />
    </div>

    <div class="wrap hero-controls">
      <span class="workbench-state" :data-playable="playable">Makey’s workshop · {{ workbenchMode }}</span>
      <template v-if="mounted && view !== 'reduced'">
        <button
          v-if="!unavailable || playable"
          type="button"
          class="key"
          :disabled="!playable || view !== 'running'"
          @click="status = slot?.action('greet') ?? ''"
        >Greet Makey</button>
        <button type="button" class="key" :aria-pressed="view === 'paused'" @click="toggle">
          {{ view === 'paused' ? 'Resume' : 'Pause' }} motion
        </button>
      </template>
      <span class="visually-hidden" aria-live="polite">{{ status }}</span>
    </div>

    <div class="wrap hero-footer">
      <ul class="facts" role="list">
        <li>{{ CHALLENGES.length }} challenges + a warm-up</li>
        <li>Build days in {{ cities }}</li>
        <li>Free · real swag</li>
      </ul>

      <div class="phase" role="group" aria-label="Where the sprint is now">
        <div class="phase-reading">
          <p class="label phase-label"><span class="phase-lamp" aria-hidden="true" /> Sprint status</p>
          <p class="phase-text" aria-live="polite">{{ line ? line.text : neutral }}</p>
        </div>
        <MwmHeroCountdown v-if="line?.target" :target="line.target" :label="line.targetLabel" />
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Stacked (phones, tablets, short screens): the copy, then the workshop full width under it. */
.hero {
  padding: clamp(2rem, 5vw, 4.5rem) 0 clamp(1.75rem, 4vw, 3.5rem);
}

.hero-in {
  container-type: inline-size;
  max-width: 36rem;
}

/* Sized to the screen: square on a phone, wider on a tablet, a band on a landscape phone. */
.hero-art {
  height: min(100vw, 72svh, 40rem);
  margin-top: clamp(1.25rem, 4vw, 2rem);
}

/* Laptops and up: the workshop fills the hero edge to edge; the copy holds the left and ends
   before the scene's focus box (FOCUS, 0.44 of the width). No ground of its own: the scene
   paints plain field yellow under it and starts the booth wall right of it. */
@media (min-width: 56.25rem) and (min-height: 35rem) {
  .hero { padding-top: 0; }

  .hero-stage {
    display: flex;
    align-items: center;
    min-height: max(32rem, calc(100svh - var(--sheet-bar-h, 4rem) - 9.5rem));
    padding-block: clamp(1.5rem, 4svh, 3rem);
  }

  .hero-grid {
    position: relative;
    z-index: 1;
    pointer-events: none;
  }

  .hero-in {
    width: min(100%, 38rem, calc(44vw - (100vw - 100%) / 2 - 2.5rem));
    max-width: none;
    pointer-events: auto;
  }

  /* Two classes: SceneSlot's own .scene-slot { position: relative } must never win on load order. */
  .hero-stage > .hero-art {
    position: absolute;
    inset: 0;
    z-index: 0;
    height: auto;
    margin: 0;
  }
}

.hero-dates {
  display: inline-block;
  padding: 0.5rem 0.7rem;
  border: 1px solid var(--field-blue);
  background: var(--color-white);
  color: var(--field-blue);
}

.hero-title {
  margin-block: 0.9rem 1.25rem;
  font-size: min(6rem, 11.5cqi);
  text-wrap: wrap;
}

.hero-title span { display: block; }
.hero-title span:last-child { font-size: 1.48em; line-height: 0.99; }

.hero-pitch {
  max-width: 33rem;
  font-size: clamp(1.075rem, 1.6vw, 1.375rem);
  line-height: 1.48;
  color: var(--pn-ink);
}

.nowrap { white-space: nowrap; }
/* The rewards, highlighted in the pitch itself: a white highlighter band under blue words. */
.hero-mark {
  padding: 0.05em 0.15em;
  margin-inline: -0.05em;
  color: var(--field-blue);
  font-weight: 750;
  text-decoration: underline;
  text-decoration-thickness: 0.1rem;
  text-underline-offset: 0.2em;
  background: linear-gradient(var(--color-white), var(--color-white)) no-repeat 0 0 / 100% 100%;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}

/* Red on white (and on yellow mid-sweep) both pass: 5.6:1 and 4.9:1. */
.hero-mark-top { color: var(--color-red-cta); }

.hero-host {
  margin: 0.6rem 0 0;
  font-size: 0.875rem;
  color: var(--pn-ink);
}

.hero-host a { color: var(--field-blue); font-weight: 700; text-underline-offset: 0.18em; }

.hero-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1.25rem;
}

.hero-key {
  min-height: 3.25rem;
  gap: 0.5rem;
  padding-inline: clamp(0.8rem, 1.4vw, 1.1rem);
  font-size: 0.9rem;
}

.hero-key:not(.key-red) {
  background: var(--color-white);
  color: var(--field-blue);
}

/* Under the scene, on its side: what the drawing is, Greet and Pause. */
.hero-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.25rem 0.8rem;
  min-height: 3rem;
  color: var(--field-blue);
}

.workbench-state {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.workbench-state[data-playable='true']::before {
  width: 0.45rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: currentColor;
  content: '';
}

.hero-controls .key {
  min-height: 2.75rem;
  padding: 0.4rem 0.65rem;
  border-color: transparent;
  font-size: 0.75rem;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.hero-controls .key:disabled { color: var(--pn-label); }

.hero-footer { margin-top: 0.5rem; }

.facts {
  display: grid;
  grid-template-columns: 1fr 1.25fr auto;
  margin: 0;
  padding: 0;
  border: 0.125rem solid var(--field-blue);
  list-style: none;
  background: var(--field-yellow);
  color: var(--field-blue);
  font-weight: 700;
  line-height: 1.4;
}

.facts li { padding: 0.75rem clamp(0.6rem, 2.4vw, 1.25rem); }
.facts li + li { border-inline-start: 1px solid currentColor; }

.phase {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 0.9rem 2rem;
  padding: clamp(0.9rem, 2vw, 1.2rem) clamp(0.85rem, 3vw, 1.5rem);
  background: var(--color-ink);
  color: var(--color-white);
}

.phase-label {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.3rem;
  color: var(--color-muted-on-dark);
}

.phase-lamp {
  width: 0.6rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--color-cyan);
}

.phase-text { margin: 0; font-weight: 650; line-height: 1.4; }

:deep(.phase-count) {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.8rem;
  margin: 0;
  font-size: 0.875rem;
  color: var(--color-muted-on-dark);
  font-variant-numeric: tabular-nums;
}

:deep(.count-unit) { white-space: nowrap; }

:deep(.count-unit b) {
  margin-right: 0.2rem;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: clamp(1.05rem, 2.4vw, 1.6rem);
  color: var(--field-yellow);
}

:deep(.count-label) { flex-basis: 100%; }

@media (max-width: 36rem) {
  .phase { grid-template-columns: minmax(0, 1fr); }
  :deep(.phase-count) { padding-top: 0.65rem; border-top: 1px solid var(--color-muted-on-dark); }
  .facts { font-size: 0.875rem; }
  .hero-controls { gap: 0.25rem; }
  .hero-controls .key { padding-inline: 0.3rem; }
}
</style>

<style>
/* The highlighter sweeps across the rewards once, left to right (unscoped: the motion gate is on html). */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .hero-pitch .hero-mark {
    animation: hero-mark-sweep 700ms cubic-bezier(0.3, 0.7, 0.2, 1) 600ms both;
  }
  html[data-motion='running'] .hero-pitch .hero-mark-top { animation-delay: 1200ms; }
}

@keyframes hero-mark-sweep {
  from { background-size: 0% 100%; }
  to { background-size: 100% 100%; }
}
</style>
