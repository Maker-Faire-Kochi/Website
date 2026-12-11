<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { computed } from 'vue'
import { EVENT, EVENT_START } from '~/composables/useCountdown'
import { TIMELINE } from '~~/shared/mwm/schedule'
import { istIso } from '../composables/phase'
import { useSprintClock } from '../composables/useSprintClock'

const { now } = useSprintClock()

/** The row whose stretch we are in: the last one already started. -1 before mount. */
const current = computed(() => {
  const n = now.value
  if (!n) return -1
  if (n >= EVENT_START) return TIMELINE.length
  return TIMELINE.findLastIndex(({ at }) => n >= at)
})
</script>

<template>
  <section id="timeline" class="field field-blue" aria-labelledby="timeline-title">
    <div class="wrap tl">
      <div class="tl-head">
        <div class="hbox" data-reveal><h2 id="timeline-title" class="display-2">Timeline</h2></div>
        <p class="copy tl-note" data-reveal>All dates and deadlines are India Standard Time (IST).</p>
        <MwmMakey scene="mwm-timeline" />
      </div>
      <ol class="tl-list">
        <li
          v-for="(t, i) in TIMELINE"
          :key="t.label"
          class="tl-row"
          data-reveal
          :class="{ 'is-now': current === i, 'is-past': current > i }"
          :aria-current="current === i ? 'step' : undefined"
        >
          <span class="tl-when">
            <time :datetime="istIso(t.at)">{{ t.when }}</time>
          </span>
          <span class="tl-what">{{ t.label }}</span>
          <span v-if="current === i" class="tl-tag">Now</span>
        </li>
        <li class="tl-row tl-faire" data-reveal :class="{ 'is-now': current === TIMELINE.length }" :aria-current="current === TIMELINE.length ? 'step' : undefined">
          <span class="tl-when">
            <time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time>
          </span>
          <span class="tl-what">Maker Faire Kochi: the best builds on show, rewards claimed in person</span>
          <span v-if="current === TIMELINE.length" class="tl-tag">Now</span>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.tl {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(2rem, 5vw, 5rem);
  align-items: start;
}

.tl-note {
  margin-top: 1.25rem;
  font-size: 1rem;
  color: var(--on-blue-label);
}

.tl-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--field-yellow);
}

.tl-row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(9rem, 2fr) minmax(0, 5fr) 3.5rem;
  gap: 0.25rem 1.5rem;
  align-items: baseline;
  padding: 1rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.3);
}

.tl-when {
  font-family: var(--font-panel);
  font-size: clamp(1rem, 1.4vw, 1.2rem);
  line-height: 1.3;
  color: var(--field-yellow);
}

.tl-what {
  font-size: 1.0625rem;
  line-height: 1.45;
}

.tl-row.is-past .tl-what {
  color: var(--on-blue-label);
}

/* The current stretch: a yellow row, the page's "you are here". */
.tl-row.is-now {
  isolation: isolate;
  overflow: clip;
  color: var(--pn-ink);
}

.tl-row.is-now::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--field-yellow);
  content: '';
}

.tl-row.is-now .tl-when {
  color: var(--field-blue);
}

.tl-tag {
  justify-self: end;
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-white);
  background: var(--color-red-cta);
}

.tl-faire {
  border-bottom: 2px solid var(--field-yellow);
}

.tl-faire .tl-what {
  font-weight: 600;
}

@media (max-width: 900px) {
  .tl {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 540px) {
  .tl-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .tl-what {
    grid-column: 1 / -1;
  }

  .tl-tag {
    grid-row: 1;
    grid-column: 2;
  }
}
</style>

<style>
/*
 * Motion (root state + reduced motion). As each row rises in (useReveal), its rule is drawn
 * across left to right like a ruled line, and the "Now" tag is stamped onto the current row.
 * Pending rows keep their rule hidden; settled rows (Pause, above the fold) are drawn as-is.
 * The rule sits inside the row (the current row clips its overflow).
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-landing .tl-row:is([data-reveal-state='pending'], [data-reveal-state='entered']) {
    border-bottom-color: transparent;
  }

  html[data-motion='running'] .mwm-landing .tl-row:is([data-reveal-state='pending'], [data-reveal-state='entered'])::after {
    position: absolute;
    inset: auto 0 0;
    height: 0.0625rem;
    background: rgba(255, 255, 255, 0.3);
    transform-origin: 0 50%;
    content: '';
  }

  html[data-motion='running'] .mwm-landing .tl-faire:is([data-reveal-state='pending'], [data-reveal-state='entered'])::after {
    height: 0.125rem;
    background: var(--field-yellow);
  }

  html[data-motion='running'] .mwm-landing .tl-row[data-reveal-state='pending']::after { transform: scaleX(0); }
  html[data-motion='running'] .mwm-landing .tl-row[data-reveal-state='entered']::after {
    animation: tl-rule 520ms var(--ease-out) calc(var(--mwm-reveal-delay, 0ms) + 80ms) backwards;
  }

  html[data-motion='running'] .mwm-landing .tl-row.is-now[data-reveal-state='entered'] > .tl-tag {
    animation: tl-stamp 380ms var(--ease-out) 420ms backwards;
  }
}

@keyframes tl-rule {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

@keyframes tl-stamp {
  0% { opacity: 0; transform: scale(1.7) rotate(-6deg); }
  60% { opacity: 1; transform: scale(0.94) rotate(-2deg); }
  100% { opacity: 1; transform: scale(1) rotate(0deg); }
}
</style>
