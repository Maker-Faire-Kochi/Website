<script setup lang="ts">
import { EVENT } from '~/composables/useCountdown'
import { SPRINT_DATES, WEEKS } from '~~/shared/mwm/schedule'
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
</script>

<template>
  <section id="top" class="field field-yellow hero" aria-labelledby="mwm-title">
    <div class="wrap hero-grid">
      <div class="hero-in">
        <p class="label hero-dates">{{ SPRINT_DATES }}</p>
        <h1 id="mwm-title" class="display hero-title"><span>Make with</span> <span>Makey</span></h1>
        <p class="lede hero-pitch">
          A free four-week online build sprint with one real-world problem a week. Build it, document it in the open,
          and the best builds are shown at Maker Faire Kochi,
          <span class="nowrap"><time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time></span>.
        </p>
        <div class="hero-keys">
          <NuxtLink to="/makewithmakey/register" class="key key-red hero-key">Register <span aria-hidden="true">↗</span></NuxtLink>
          <NuxtLink to="/makewithmakey/submit" class="key hero-key">Submit a build <span aria-hidden="true">↗</span></NuxtLink>
        </div>
      </div>

      <div class="hero-workbench">
        <div class="workbench-head">
          <p class="label">Makey’s workbench</p>
        </div>
        <!-- sizes: the workbench's own width (full below 37rem, capped at 37rem when stacked,
             about half the screen beside the copy (50vw: a raised text setting widens it past 46%), 40.5rem at the 82.5rem wrap, a rem per 1/120 from 1920px;
             rem follows the visitor's default font size). -->
        <ThreeSceneSlot
          ref="slot"
          scene="mwm-hero"
          poster="/img/scenes/mwm-hero"
          poster-version="workbench"
          phone-media="(max-width: 46rem)"
          sizes="(max-width: 37rem) 100vw, (max-width: 52rem) 37rem, (max-width: 88rem) 50vw, (max-width: 1919px) 40.5rem, max(34vw, 40.5rem)"
          class="hero-art"
          aria-hidden="true"
          priority
          @playable="setPlayable"
          @unavailable="unavailable = true"
        />
        <div class="hero-controls">
          <span class="workbench-state" :data-playable="playable">{{ workbenchMode }}</span>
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
      </div>
    </div>

    <div class="wrap hero-footer">
      <ul class="facts" role="list">
        <li>{{ CHALLENGES.length }} challenges + a warm-up</li>
        <li>Build days in {{ cities }}</li>
        <li>Free</li>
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
.hero {
  padding: clamp(2rem, 5vw, 4.5rem) 0 clamp(1.75rem, 4vw, 3.5rem);
  background-image: radial-gradient(circle at 1px 1px, rgb(43 25 217 / 13%) 1px, transparent 1.1px);
  background-size: 1.5rem 1.5rem;
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr);
  gap: clamp(1.5rem, 4vw, 4rem);
  align-items: center;
}

.hero-in {
  container-type: inline-size;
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

.hero-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 1.5rem;
}

.hero-key {
  min-height: 3.25rem;
  gap: 0.75rem;
  padding-inline: clamp(0.8rem, 2vw, 1.4rem);
  font-size: 0.9rem;
}

.hero-key:not(.key-red) {
  background: var(--color-white);
  color: var(--field-blue);
}

.hero-workbench {
  border: 0.125rem solid var(--field-blue);
  color: var(--field-blue);
  box-shadow: 0.4rem 0.4rem 0 var(--field-blue);
}

.workbench-head, .hero-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.8rem;
  padding-inline: clamp(0.625rem, 2vw, 1rem);
  background: var(--color-white);
}

.workbench-head {
  justify-content: space-between;
  min-height: 2.75rem;
  padding-block: 0.45rem;
  border-bottom: 1px solid currentColor;
}

.workbench-state {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-inline-end: auto;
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

.hero-art { aspect-ratio: 5 / 4; }

.hero-controls {
  justify-content: flex-end;
  min-height: 3.5rem;
  padding-block: 0.25rem;
  border-top: 1px solid currentColor;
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

.hero-footer { margin-top: clamp(1.5rem, 4vw, 3rem); }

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

@media (max-width: 52rem) {
  .hero-grid { grid-template-columns: minmax(0, 1fr); }
  .hero-in { max-width: 36rem; }
  .hero-workbench { width: min(100%, 37rem); }
}

@media (max-width: 36rem) {
  .phase { grid-template-columns: minmax(0, 1fr); }
  :deep(.phase-count) { padding-top: 0.65rem; border-top: 1px solid var(--color-muted-on-dark); }
  .facts { font-size: 0.875rem; }
  .hero-controls { gap: 0.25rem; }
  .hero-controls .key { padding-inline: 0.3rem; }
}
</style>
