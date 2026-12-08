<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { FINAL_DEADLINE, WEEKS } from '~~/shared/mwm/schedule'
import { FINAL_LABEL, FINAL_MINUTE, istIso, weekState } from '../composables/phase'
import { useChallengeFeed } from '../composables/useChallengeFeed'
import { useSprintClock } from '../composables/useSprintClock'

const { now } = useSprintClock()
// Built from parts: Node and browsers disagree on the day period's case ("AM" / "am"), which breaks hydration.
const dropParts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true })
const dropTime = (d: Date) => {
  const part = (type: string) => dropParts.formatToParts(d).find((x) => x.type === type)?.value ?? ''
  return `${part('hour')}:${part('minute')} ${part('dayPeriod').toLowerCase()}`
}
const { data, error, status, refresh } = useChallengeFeed()
const pending = computed(() => status.value === 'pending')
const showSkeletons = computed(() => !data.value && status.value !== 'error')

const cards = computed(() => WEEKS.map((week) => {
  const info = data.value?.find(({ id }) => id === week.id)
  return {
    week,
    label: info?.label ?? week.title,
    dropsAt: info?.dropsAt ?? istIso(week.opens),
    brief: info && 'summary' in info ? info : null,
    // The first render can say the brief was released without using the visitor's clock.
    state: now.value ? weekState(week, now.value) : null,
  }
}))

// Use the same public cards as the section, including the warm-up before week 1.
const dropWeek = computed(() => error.value ? undefined : cards.value.findLast(c => c.brief && c.state?.kind !== 'closed')?.week.id)
const lockedWeek = computed(() => error.value || !data.value ? undefined : cards.value.find(c => !c.brief)?.week.id)

const update = () => { void refresh({ dedupe: 'defer' }) }
const boundaries = [...WEEKS.map(({ opens }) => opens.getTime()), FINAL_DEADLINE.getTime()]
watch(now, (current, previous) => {
  if (current && previous && boundaries.some((time) => +previous < time && time <= +current)) update()
})
onMounted(() => window.addEventListener('focus', update))
onUnmounted(() => window.removeEventListener('focus', update))
</script>

<template>
  <section id="challenges" class="field field-paper" aria-labelledby="challenges-title">
    <div class="wrap">
      <div class="ch-head" data-reveal>
        <div class="hbox"><h2 id="challenges-title" class="display-2">The challenges</h2></div>
        <p class="copy">
          One drops every Tuesday. Each stays open until the final deadline,
          <time :datetime="istIso(FINAL_MINUTE)">{{ FINAL_LABEL }}</time>. Submit within the challenge week to be on time.
        </p>
      </div>

      <p class="visually-hidden" role="status">{{ showSkeletons ? 'Loading challenges…' : '' }}</p>
      <div v-if="error" class="ch-error">
        <p role="alert">Challenge details are temporarily unavailable.</p>
        <button type="button" class="key request-key" :aria-busy="pending" :disabled="pending" @click="update">Retry</button>
      </div>
      <ol class="ch-list" role="list" :aria-busy="showSkeletons" :data-reveal-stagger="showSkeletons ? undefined : ''">
        <li
          v-for="{ week: w, label, dropsAt, brief, state } in cards"
          :key="w.id"
          :id="`week-${w.id}`"
          class="ch-card mwm-anchor"
          :data-has-crate="w.id === dropWeek || w.id === lockedWeek ? '' : undefined"
          :class="{ 'is-warmup': w.id === 0, 'is-current': brief && state?.kind === 'current' }"
          :aria-labelledby="showSkeletons ? undefined : `week-${w.id}-title`"
          :aria-hidden="showSkeletons || undefined"
        >
          <div v-if="showSkeletons" class="ch-copy">
            <div class="ch-top">
              <LoadingSkeleton :width="7" :height="1.65" />
              <LoadingSkeleton :width="4" :height="1.65" />
            </div>
            <LoadingSkeleton :width="20" :height="2.16" />
            <LoadingSkeleton :width="12" :height="2.6" />
            <LoadingSkeleton shape="block" :width="8" :height="3" class="ch-brief" />
          </div>
          <div v-else class="ch-copy" data-reveal>
            <div class="ch-top">
              <span class="label ch-week">{{ w.id === 0 ? 'Week 0 · warm-up' : `Week ${w.id}` }}</span>
              <span v-if="!brief" class="ch-badge is-soon">{{ error ? 'Unavailable' : 'Locked' }}</span>
              <span v-else-if="state?.kind === 'current'" class="ch-badge is-open">Open now</span>
              <span v-else-if="state?.kind === 'open'" class="ch-badge">{{ w.onTimeEnds ? 'Open for late entries' : 'Open' }}</span>
              <span v-else-if="state?.kind === 'closed'" class="ch-badge">Submissions closed</span>
              <span v-else class="ch-badge">Brief released</span>
            </div>
            <h3 :id="`week-${w.id}-title`" class="ch-title">{{ label }}</h3>
            <dl class="ch-dates">
              <div>
                <dt>Opens</dt>
                <dd><time :datetime="dropsAt">{{ w.opensLabel }} · {{ dropTime(w.opens) }} IST</time></dd>
              </div>
              <div v-if="brief && w.onTimeEnds && w.onTimeLabel">
                <dt>On time until</dt>
                <dd><time :datetime="w.onTimeEnds.toISOString()">{{ w.onTimeLabel }}</time></dd>
              </div>
            </dl>
            <p v-if="brief" class="ch-summary">{{ brief.summary }}</p>
            <NuxtLink :to="`/makewithmakey/challenges/${w.id}`" class="key ch-brief">
              Full brief<span class="visually-hidden"> for Week {{ w.id }}: {{ label }}</span>
            </NuxtLink>
          </div>
          <MwmMakey v-if="w.id === dropWeek" scene="mwm-drop" :week="w.id" class="ch-crate" />
          <MwmMakey v-else-if="w.id === lockedWeek" scene="mwm-drop-locked" :week="w.id" class="ch-crate" />
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.ch-head {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 1.25rem clamp(2rem, 5vw, 5rem);
  align-items: end;
}

.ch-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(0.75rem, 2vw, 1.5rem);
  margin: clamp(1.5rem, 3vw, 2.5rem) 0 0;
  padding: 0;
  list-style: none;
}

.ch-error {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.ch-card {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  min-block-size: calc(11.61rem + 2 * clamp(1rem, 2vw, 1.5rem));
  padding: clamp(1rem, 2vw, 1.5rem);
  border: 0.125rem solid transparent;
  --mwm-card-fill: var(--color-white);
}

/* The painted frame can lift alongside the copy while the crate stays put. */
.ch-card::before {
  position: absolute;
  inset: -0.125rem;
  z-index: -1;
  border: 0.125rem var(--mwm-card-border-style, solid) var(--mwm-card-border-color, var(--pn-ink));
  background: var(--mwm-card-fill);
  box-shadow: var(--mwm-card-inset, none);
  content: '';
}

/* Size the heading to the text column, including when a crate sits beside it. */
.ch-copy {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

/* The canvas sits below content. Leave its column transparent. */
.ch-card[data-has-crate] {
  grid-template-columns: minmax(0, 1fr) minmax(6.5rem, 25%);
  --mwm-card-fill: transparent;
}

.ch-crate {
  width: min(100%, 10rem);
  text-align: center;
  align-self: center;
  justify-self: center;
}

.ch-crate :deep(.mwm-replay) {
  padding-inline: 0.5rem;
  line-height: 1.25;
}

/* The warm-up: one wide, lighter card across the top. */
.ch-card.is-warmup {
  grid-column: 1 / -1;
  --mwm-card-fill: transparent;
  --mwm-card-border-style: dashed;
  --mwm-card-border-color: rgb(34 34 34 / 0.5);
}

.ch-card.is-current {
  --mwm-card-border-color: var(--field-blue);
  --mwm-card-inset: inset 0 0.25rem 0 var(--field-blue);
}

.ch-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
}

.ch-week {
  color: var(--field-blue);
}

.ch-badge {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  border: 0.0625rem solid currentColor;
  color: var(--pn-label);
}

.ch-badge.is-open {
  color: var(--color-white);
  background: var(--field-blue);
  border-color: var(--field-blue);
}

.ch-badge.is-soon {
  color: var(--field-blue);
}

/* "CAPTURE THE CONVERSATION" wraps; its longest word (CONVERSATION, about 10.5em) must fit. */
.ch-title {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(2rem, 8.5cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
  text-wrap: balance;
  color: var(--pn-ink);
}

.ch-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin: 0;
}

.ch-dates dt {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pn-label);
}

.ch-dates dd {
  margin: 0.15rem 0 0;
  font-weight: 700;
  font-size: 1rem;
}

.ch-summary {
  max-width: 68ch;
  margin: 0;
  font-size: 1rem;
  line-height: 1.5;
}

.ch-brief {
  align-self: flex-start;
  margin-top: auto;
  min-block-size: 3rem;
}

@media (max-width: 47rem) {
  .ch-head,
  .ch-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 23rem) {
  .ch-card[data-has-crate] { grid-template-columns: minmax(0, 1fr); }
}
</style>
