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
const { data, error, refresh } = await useChallengeFeed()

const cards = computed(() => WEEKS.map((week) => {
  const info = data.value?.find(({ id }) => id === week.id)
  return {
    week,
    label: info?.label ?? week.title,
    dropsAt: info?.dropsAt ?? istIso(week.opens),
    brief: info && 'summary' in info ? info : null,
    // null until mounted: the server renders a dropped card without a current-week badge.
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
      <div class="ch-head">
        <div class="hbox"><h2 id="challenges-title" class="display-2">The challenges</h2></div>
        <p class="copy">
          One drops every Tuesday. Each stays open until the final deadline,
          <time :datetime="istIso(FINAL_MINUTE)">{{ FINAL_LABEL }}</time>; submit inside its week to be on time.
        </p>
      </div>

      <p v-if="error" role="status">Challenge details are temporarily unavailable. <button type="button" class="key" @click="update">Retry</button></p>
      <ol class="ch-list">
        <li
          v-for="{ week: w, label, dropsAt, brief, state } in cards"
          :key="w.id"
          :id="`week-${w.id}`"
          class="ch-card"
          :data-has-crate="w.id === dropWeek || w.id === lockedWeek ? '' : undefined"
          :class="{ 'is-warmup': w.id === 0, 'is-current': brief && state?.kind === 'current', 'is-future': !brief }"
          :aria-labelledby="`week-${w.id}-title`"
        >
          <div class="ch-copy">
            <div class="ch-top">
              <span class="label ch-week">{{ w.id === 0 ? 'Week 0 · warm-up' : `Week ${w.id}` }}</span>
              <span v-if="!brief" class="ch-badge is-soon">{{ error ? 'Unavailable' : 'Locked' }}</span>
              <span v-else-if="state?.kind === 'current'" class="ch-badge is-open">Open now</span>
              <span v-else-if="state?.kind === 'open'" class="ch-badge">{{ w.onTimeEnds ? 'Open · late entries' : 'Open' }}</span>
              <span v-else-if="state?.kind === 'closed'" class="ch-badge">Closed</span>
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
            <NuxtLink v-if="brief" :to="`/makewithmakey/challenges/${w.id}`" class="key ch-brief">Full brief</NuxtLink>

            <ReadMore v-if="brief" class="ch-more">
              <div class="ch-lists">
                <div>
                  <h4 class="label ch-sub">Must have</h4>
                  <ul class="ch-ul is-must">
                    <li v-for="m in brief.mustHave" :key="m">{{ m }}</li>
                  </ul>
                </div>
                <div v-if="brief.stretch.length">
                  <h4 class="label ch-sub">Stretch</h4>
                  <ul class="ch-ul">
                    <li v-for="s in brief.stretch" :key="s">{{ s }}</li>
                  </ul>
                </div>
              </div>

              <div class="ch-notes">
                <div>
                  <h4 class="label ch-sub">Starting points</h4>
                  <p>{{ brief.startingPoints }}</p>
                </div>
                <div>
                  <h4 class="label ch-sub">Why it matters here</h4>
                  <p>{{ brief.whyHere }}</p>
                </div>
              </div>
            </ReadMore>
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
  gap: clamp(1.25rem, 2.5vw, 2rem);
  margin: clamp(2rem, 4vw, 3.5rem) 0 0;
  padding: 0;
  list-style: none;
}

/* Each card is a size container, so a long title sizes to the card. */
.ch-card {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: clamp(1.25rem, 3vw, 2rem);
  background: var(--color-white);
  border: 2px solid var(--pn-ink);
}

.ch-copy {
  display: contents;
}

/* The canvas sits below content. Leave its column transparent. */
.ch-card[data-has-crate] {
  background: transparent;
}

.ch-crate {
  width: min(100%, 12rem, 40svh);
  text-align: center;
  align-self: center;
}

@media (min-width: 1100px) {
  .ch-card[data-has-crate] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(9.25rem, 34%);
    align-items: start;
  }

  .ch-card[data-has-crate] .ch-copy {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    container-type: inline-size;
  }
}

/* The warm-up: one wide, lighter card across the top. */
.ch-card.is-warmup {
  grid-column: 1 / -1;
  background: transparent;
  border-style: dashed;
  border-color: rgba(34, 34, 34, 0.5);
}

.ch-card.is-current {
  border-color: var(--field-blue);
  box-shadow: inset 0 6px 0 var(--field-blue);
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
  padding: 0.3rem 0.6rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  border: 2px solid currentColor;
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
  font-size: min(2.75rem, 8.5cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
  text-wrap: balance;
  color: var(--pn-ink);
}

.is-warmup .ch-title {
  font-size: min(2.25rem, 8.5cqi);
}

.ch-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 2rem;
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
  margin: 0;
  font-size: 1.0625rem;
  line-height: 1.6;
}

.ch-brief { align-self: flex-start; }

.ch-lists,
.ch-notes {
  display: grid;
  gap: 1.25rem;
}

.ch-notes {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(34, 34, 34, 0.25);
}

.is-warmup .ch-lists,
.is-warmup .ch-notes {
  grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
}

.ch-sub {
  margin-bottom: 0.5rem;
  color: var(--pn-ink);
}

.ch-ul {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 1rem;
  line-height: 1.55;
}

.ch-ul li + li {
  margin-top: 0.35rem;
}

.ch-ul.is-must li::marker {
  color: var(--color-red-cta);
}

.ch-notes p {
  margin: 0;
  font-size: 1rem;
  line-height: 1.55;
}

@media (max-width: 900px) {
  .ch-head,
  .ch-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
