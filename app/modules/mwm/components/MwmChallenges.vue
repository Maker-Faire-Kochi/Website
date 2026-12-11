<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { computed, shallowRef, watch } from 'vue'
import { FINAL_LABEL, FINAL_MINUTE, WEEKS } from '~~/shared/mwm/schedule'
import { istIso } from '../composables/phase'
import { useChallengeFeed } from '../composables/useChallengeFeed'
import { useMwmAccount } from '../composables/useMwmAccount'

const { openWeeks } = useMwmAccount()
// Built from parts: Node and browsers disagree on the day period's case ("AM" / "am"), which breaks hydration.
const dropParts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true })
// The weeks are fixed instants: format each once (one formatToParts call), not on every render.
const dropTimes = new Map<number, string>()
const dropTime = (d: Date) => {
  let label = dropTimes.get(d.getTime())
  if (label === undefined) {
    const parts = dropParts.formatToParts(d)
    const part = (type: string) => parts.find((x) => x.type === type)?.value ?? ''
    label = `${part('hour')}:${part('minute')} ${part('dayPeriod').toLowerCase()}`
    dropTimes.set(d.getTime(), label)
  }
  return label
}
const { data, error, status, refresh } = useChallengeFeed({ lazy: true, timeout: 6000 })
const lastSuccess = shallowRef(data.value)
watch(data, (next) => {
  if (next) lastSuccess.value = next
}, { flush: 'sync' })
const latest = computed(() => data.value ?? lastSuccess.value)
const pending = computed(() => status.value === 'pending')
const loadingDetails = computed(() => !latest.value && status.value !== 'error')

const cards = computed(() => WEEKS.map((week) => {
  const info = latest.value?.find(({ id }) => id === week.id)
  return {
    week,
    label: info?.label ?? week.title,
    dropsAt: info?.dropsAt ?? istIso(week.opens),
    brief: info && 'summary' in info ? info : null,
    state: !openWeeks.value ? null : openWeeks.value.at(-1) === week.id
      ? 'current' : openWeeks.value.includes(week.id) ? 'open' : 'closed',
  }
}))

// Use the same public cards as the section, including the warm-up before week 1.
const dropWeek = computed(() => cards.value.findLast(c => c.brief && c.state !== 'closed')?.week.id)
const lockedWeek = computed(() => latest.value ? cards.value.find(c => !c.brief)?.week.id : undefined)

const update = () => { void refresh({ dedupe: 'defer' }) }
</script>

<template>
  <section id="challenges" class="field field-paper" aria-labelledby="challenges-title">
    <div class="wrap">
      <div class="ch-head" data-reveal>
        <div class="hbox"><h2 id="challenges-title" class="display-2">The challenges</h2></div>
        <p class="copy">
          One drops every Monday. Each stays open until the final deadline,
          <time :datetime="istIso(FINAL_MINUTE)">{{ FINAL_LABEL }}</time>.
        </p>
      </div>

      <p class="visually-hidden" role="status">{{ loadingDetails ? 'Checking challenge availability…' : '' }}</p>
      <div v-if="error" class="ch-error">
        <p role="alert">Challenge details are temporarily unavailable.</p>
        <button type="button" class="key request-key" :aria-busy="pending" :disabled="pending" @click="update">Retry</button>
      </div>
      <ol class="ch-list" role="list" data-reveal-stagger>
        <li
          v-for="{ week: w, label, dropsAt, brief, state } in cards"
          :key="w.id"
          :id="`week-${w.id}`"
          class="ch-card mwm-anchor"
          :data-has-crate="w.id === dropWeek || w.id === lockedWeek ? '' : undefined"
          :class="{ 'is-warmup': w.id === 0, 'is-current': brief && state === 'current', 'is-released': brief }"
          :aria-labelledby="`week-${w.id}-title`"
        >
          <div class="ch-copy" data-reveal>
            <!-- A sealed brief is taped shut; the newest dropped one has its tape peeled off as it comes into view. -->
            <span v-if="!loadingDetails && !error && (!brief || w.id === dropWeek)" class="ch-seal"
              :class="{ 'is-peel': brief }" aria-hidden="true" />
            <div class="ch-top">
              <span class="label ch-week">{{ w.id === 0 ? 'Week 0 · warm-up' : `Week ${w.id}` }}</span>
              <span v-if="loadingDetails" class="ch-badge is-soon">Checking status…</span>
              <span v-else-if="error" class="ch-badge is-soon">Status unavailable</span>
              <span v-else-if="!brief" class="ch-badge is-soon">Locked</span>
              <span v-else-if="state === 'current'" class="ch-badge is-open">Open now</span>
              <span v-else-if="state === 'open'" class="ch-badge">Open</span>
              <span v-else-if="state === 'closed'" class="ch-badge">Submissions closed</span>
              <span v-else class="ch-badge">Brief released</span>
            </div>
            <h3 :id="`week-${w.id}-title`" class="ch-title">{{ label }}</h3>
            <dl class="ch-dates">
              <div>
                <dt>Opens</dt>
                <dd><time :datetime="dropsAt">{{ w.opensLabel }} · {{ dropTime(w.opens) }} IST</time></dd>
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
  position: relative;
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

/* Packing tape across the top edge of a sealed card. */
.ch-seal {
  position: absolute;
  top: calc(-1 * clamp(1rem, 2vw, 1.5rem) - 0.75rem);
  left: 50%;
  z-index: 1;
  width: 5rem;
  height: 1.25rem;
  translate: -50% 0;
  rotate: -4deg;
  border-inline: 0.0625rem dashed rgb(34 34 34 / 0.35);
  background: repeating-linear-gradient(90deg, rgb(255 232 108 / 0.92) 0 0.3rem, rgb(250 218 70 / 0.92) 0.3rem 0.6rem);
  box-shadow: 0 0.0625rem 0 rgb(34 34 34 / 0.25);
  transform-origin: 0 50%;
  pointer-events: none;
}

/* The peeled tape is only ever seen leaving. */
.ch-seal.is-peel { opacity: 0; }

@media (forced-colors: active) {
  .ch-seal { display: none; }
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

<style>
/*
 * Motion (root state + reduced motion; card lift/shadow live in MwmPage.vue).
 * - Sealed cards: the tape is pressed on when the status arrives.
 * - The newest dropped card: still taped while below the fold, the tape peels away as it reveals.
 * - Released cards without a crate tilt a touch on hover, like a card picked up off the table.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] #challenges .ch-seal:not(.is-peel) { animation: ch-tape-on 320ms var(--ease-out) backwards; }

  html[data-motion='running'] #challenges [data-reveal-state='pending'] > .ch-seal.is-peel { opacity: 1; }
  html[data-motion='running'] #challenges [data-reveal-state='entered'] > .ch-seal.is-peel {
    animation: ch-tape-peel 620ms var(--ease-out) calc(var(--mwm-reveal-delay, 0ms) + 360ms) backwards;
  }

  html[data-motion='running'] #challenges .ch-card.is-released:not([data-has-crate]) {
    transition: rotate 200ms var(--ease-out);
  }
  @media (hover: hover) {
    html[data-motion='running'] #challenges .ch-card.is-released:not([data-has-crate]):hover { rotate: -0.6deg; }
  }
}

@keyframes ch-tape-on {
  from { opacity: 0; scale: 1.25; }
  to { opacity: 1; scale: 1; }
}

@keyframes ch-tape-peel {
  0% { opacity: 1; transform: none; }
  35% { opacity: 1; transform: translate(0.2rem, -0.3rem) rotate(-12deg); }
  100% { opacity: 0; transform: translate(1.75rem, -1.5rem) rotate(-28deg); }
}
</style>
