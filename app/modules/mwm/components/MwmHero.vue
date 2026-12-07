<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { mwmKeepOut, type ScreenRect } from '~/three/core/signal'
import { EVENT } from '~/composables/useCountdown'
import { TIMELINE, WEEKS } from '~~/shared/mwm/schedule'
import { BUILDATHON } from '~~/shared/mwm/types'
import { challengeCountWord, CHALLENGES, countdownUnits, phaseLine } from '../composables/phase'
import { useSprintClock } from '../composables/useSprintClock'

const { tick } = useSprintClock()

const registration = TIMELINE.find((t) => t.label === 'Registration open')
const cities = BUILDATHON.filter((b) => b.value !== 'online').map((b) => b.label).join(' and ')
const firstDrop = WEEKS.find((w) => w.id === 1)!

/** What the server renders: true at any moment, so the client's first render matches it. */
const neutral = `${challengeCountWord} challenges, one a week, from ${firstDrop.opensLabel}`

const line = computed(() => (tick.value ? phaseLine(tick.value) : null))
const units = computed(() => (tick.value && line.value?.target ? countdownUnits(line.value.target, tick.value) : null))

// Standalone document entry needs the same server-side Save-Data hint as /.
useState('hero-save-data', () => useRequestHeaders(['save-data'])['save-data'] === 'on')
const { view, toggle } = useMotion()
const playfield = ref<HTMLElement | null>(null)
const slot = ref<{ action: (name: string) => string | null } | null>(null)
const unavailable = ref(false)
const status = ref('')
let observer: ResizeObserver | undefined
let measureRaf = 0

function measure() {
  measureRaf = 0
  const field = playfield.value
  const stage = field?.querySelector<HTMLElement>('.mwm-hero-scene')?.getBoundingClientRect()
  if (!field || !stage?.width || !stage.height) return
  const rects: ScreenRect[] = []
  for (const node of field.querySelectorAll('[data-mwm-keep-out]')) {
    const r = node.getBoundingClientRect()
    if (r.right <= stage.left || r.left >= stage.right || r.bottom <= stage.top || r.top >= stage.bottom) continue
    rects.push({
      x0: (r.left - stage.left) / stage.width, x1: (r.right - stage.left) / stage.width,
      y0: (r.top - stage.top) / stage.height, y1: (r.bottom - stage.top) / stage.height,
    })
  }
  if (JSON.stringify(rects) === JSON.stringify(mwmKeepOut.rects)) return
  mwmKeepOut.rects = rects
  mwmKeepOut.version++
}

function scheduleMeasure() {
  if (!measureRaf) measureRaf = requestAnimationFrame(measure)
}

onMounted(() => {
  const field = playfield.value
  if (!field) return
  measure()
  observer = new ResizeObserver(scheduleMeasure)
  observer.observe(field)
  for (const node of field.querySelectorAll('[data-mwm-keep-out]')) observer.observe(node)
  window.addEventListener('resize', scheduleMeasure, { passive: true })
  document.fonts.addEventListener('loadingdone', scheduleMeasure)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(measureRaf)
  window.removeEventListener('resize', scheduleMeasure)
  document.fonts.removeEventListener('loadingdone', scheduleMeasure)
  mwmKeepOut.rects = []
  mwmKeepOut.version++
})
</script>

<template>
  <section id="top" class="field field-yellow hero" aria-labelledby="mwm-title">
    <div ref="playfield" class="mwm-playfield">
      <ThreeSceneSlot
        ref="slot"
        scene="mwm-hero"
        poster="/img/scenes/mwm-hero"
        phone-media="(max-width: 900px)"
        input-host=".mwm-playfield"
        class="mwm-hero-scene"
        aria-hidden="true"
        priority
        @unavailable="unavailable = true"
      />
      <div class="wrap hero-in">
        <div class="hero-title-box" data-mwm-keep-out>
          <h1 id="mwm-title" class="display hero-title">Make with Makey</h1>
        </div>
        <div class="hero-words" data-mwm-keep-out>
          <p class="lede hero-pitch">
            A free online build sprint: one real-world problem a week. Build it, document it in the open,
            and the best builds are shown at Maker Faire Kochi,
            <span class="nowrap"><time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time></span>.
          </p>
          <div class="hero-keys">
            <NuxtLink to="/makewithmakey/register" class="key key-red hero-key">Register</NuxtLink>
            <NuxtLink to="/makewithmakey/submit" class="key hero-key">Submit a build</NuxtLink>
          </div>
        </div>
      </div>
    </div>
    <div class="wrap mwm-hero-controls">
      <button
        type="button"
        class="key"
        :class="{ 'is-hidden': unavailable || view === 'reduced' }"
        :disabled="unavailable || view !== 'running'"
        @click="status = slot?.action('greet') ?? ''"
      >Greet Makey</button>
      <button
        v-if="view !== 'reduced'"
        type="button"
        class="key"
        :aria-pressed="view === 'paused'"
        @click="toggle"
      >{{ view === 'paused' ? 'Resume' : 'Pause' }} motion</button>
      <span class="visually-hidden" aria-live="polite">{{ status }}</span>
    </div>

    <div class="wrap">
      <ul class="facts">
        <li v-if="registration">
          <span class="label fact-k">Registration open</span>
          <span class="fact-v">{{ registration.when.replace(' to ', ' – ') }}</span>
        </li>
        <li>
          <span class="label fact-k">Challenges</span>
          <span class="fact-v">{{ CHALLENGES.length }}, one a week</span>
        </li>
        <li>
          <span class="label fact-k">Teams</span>
          <span class="fact-v">Up to 4 people</span>
        </li>
        <li>
          <span class="label fact-k">Where</span>
          <span class="fact-v">Online, from anywhere</span>
          <span class="fact-sub">plus build days in {{ cities }}</span>
        </li>
      </ul>

      <div class="phase" role="group" aria-label="Where the sprint is now">
        <span class="phase-lamp" aria-hidden="true" />
        <p class="phase-text" aria-live="polite">{{ line ? line.text : neutral }}</p>
        <p v-if="units && line?.target" class="phase-count">
          <span v-for="u in units" :key="u.key" class="count-unit" aria-hidden="true"><b>{{ u.value }}</b>{{ u.label }}</span>
          <span class="count-label" aria-hidden="true">{{ line.targetLabel }}</span>
          <span class="visually-hidden">{{ units[0]!.value }} days {{ units[1]!.value }} hours {{ units[2]!.value }} minutes {{ line.targetLabel }}</span>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  padding: clamp(3.5rem, 8vw, 7rem) 0 clamp(3rem, 6vw, 5rem);
}

.mwm-playfield {
  aspect-ratio: 12 / 5;
}

.mwm-playfield > .mwm-hero-scene {
  position: absolute;
  inset: 0;
}

.mwm-playfield .hero-in {
  position: relative;
}

.mwm-hero-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
}

.mwm-hero-controls .is-hidden {
  visibility: hidden;
}

.hero-in {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  column-gap: clamp(2rem, 5vw, 5rem);
  align-items: end;
}

/* "MAKE WITH" (about 8.6em) is the widest line: it must fit the box at every width. */
.hero-title-box {
  container-type: inline-size;
}

.hero-title {
  font-size: min(9rem, 11cqi);
}

.hero-pitch {
  color: var(--field-blue);
}

.nowrap {
  white-space: nowrap;
}

.hero-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1.75rem;
}

.hero-key {
  min-height: 56px;
  padding-inline: 1.75rem;
  font-size: 1rem;
}

.hero-key:not(.key-red) {
  color: var(--field-blue);
}

.facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.5rem clamp(1.5rem, 3vw, 3rem);
  margin: clamp(2.5rem, 5vw, 4rem) 0 0;
  padding: 0;
  list-style: none;
}

.facts li {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-top: 0.9rem;
  border-top: 2px solid var(--field-blue);
}

.fact-k {
  color: var(--pn-ink);
}

.fact-v {
  font-family: var(--font-panel);
  font-size: clamp(1.1rem, 1.6vw, 1.4rem);
  line-height: 1.25;
  color: var(--field-blue);
}

/* The live strip: an ink band, the one place the page says where the sprint is. */
.phase {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
  margin-top: clamp(2rem, 4vw, 3rem);
  padding: 1rem 1.25rem;
  background: var(--color-ink);
  color: var(--color-white);
}

.phase-lamp {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: var(--color-cyan);
  flex-shrink: 0;
}

.phase-text {
  flex: 1 1 20rem;
  min-width: 0;
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.4;
}

.phase-count {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.9rem;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.2;
  color: var(--color-muted-on-dark);
  font-variant-numeric: tabular-nums;
}

.count-unit {
  white-space: nowrap;
}

.fact-sub {
  font-size: 1rem;
  line-height: 1.4;
}

.count-unit b {
  margin-right: 0.2rem;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: 1.5rem;
  color: var(--field-yellow);
}

.count-label {
  flex-basis: 100%;
}

@media (prefers-reduced-motion: no-preference) {
  .phase-lamp {
    animation: lamp 2s ease-in-out infinite;
  }
}

@keyframes lamp {
  50% { opacity: 0.35; }
}

@media (max-width: 900px) {
  .mwm-playfield {
    display: flex;
    flex-direction: column;
    aspect-ratio: auto;
  }

  .mwm-playfield > .mwm-hero-scene {
    position: relative;
    order: 1;
    aspect-ratio: 5 / 4;
  }

  .hero-in {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 1.5rem;
  }

  .hero-title {
    font-size: min(7rem, 13cqi);
  }

  .facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .facts {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }

  .hero-key {
    flex: 1 1 100%;
  }

  .count-unit b {
    font-size: 1.25rem;
  }
}
</style>
