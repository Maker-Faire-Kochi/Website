<script setup lang="ts">
import { REWARDS } from '~~/shared/mwm/schedule'
import { PASSPORT_LINK, REGISTER_LINK, useMwmAccount } from '../composables/useMwmAccount'
import MwmMakey from './MwmMakey.vue'

const { account } = useMwmAccount()

const sampleWeeks: readonly { week: number, status?: 'Submitted' | 'Accepted', onTime?: boolean }[] = [
  { week: 0, status: 'Submitted' },
  { week: 1, status: 'Accepted', onTime: true },
  { week: 2, status: 'Accepted' },
  { week: 3 },
  { week: 4 },
]
</script>

<template>
  <section id="rewards" class="field field-yellow" aria-labelledby="rewards-title">
    <div class="wrap">
      <div id="passport" class="hbox mwm-anchor" data-reveal><h2 id="rewards-title" class="display-2">Your passport</h2></div>
      <div class="passport-layout">
        <div class="passport-demo">
          <div class="passport-pair">
            <div class="field-blue passport-card" data-reveal="effect">
              <p class="label sample-label">Sample passport</p>
              <h3 class="label">Maker passport</h3>
              <p class="display-3 passport-name">Your name</p>
              <p class="passport-no">MWM-27-00000</p>
              <ol class="passport-weeks" aria-label="Sample passport weeks" role="list">
                <li v-for="week in sampleWeeks" :key="week.week" class="passport-week">
                  <span class="label"><span class="visually-hidden">Week </span><span aria-hidden="true">W</span>{{ week.week }}</span>
                  <template v-if="week.status">
                    <span>{{ week.status }}<template v-if="week.onTime"> · On time</template></span>
                    <span class="stamp" :class="{ 'stamp-accepted': week.status === 'Accepted' }" :style="{ '--reveal-i': week.week }" aria-hidden="true">{{ week.status }}</span>
                  </template>
                </li>
              </ol>
            </div>
            <MwmMakey scene="mwm-stamp" class="passport-makey" />
          </div>
        </div>

        <div class="rewards-ladder">
          <h3 class="display-3 ladder-title" data-reveal>Rewards ladder</h3>
          <ol class="ladder" role="list" data-reveal="effect" data-reveal-stagger>
            <li v-for="r in REWARDS" :key="r.milestone" class="rung" data-reveal>
              <strong>{{ r.milestone }}</strong>
              <span>{{ r.reward }}</span>
            </li>
          </ol>
          <div class="passport-keys" data-reveal>
            <NuxtLink v-if="account?.registered" :to="PASSPORT_LINK" class="key key-red">Open your passport</NuxtLink>
            <NuxtLink v-else :to="REGISTER_LINK" class="key key-red">Get your passport</NuxtLink>
            <NuxtLink to="/makewithmakey/guide#judging" class="key">How builds are judged</NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.passport-layout {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  align-items: start;
  gap: clamp(1.5rem, 4vw, 3.5rem);
  margin-top: clamp(1.25rem, 3vw, 2.5rem);
}

.passport-demo {
  container-type: inline-size;
}

.passport-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(6.5rem, 26%);
  /* Makey stands at the card's foot, as if at the desk it is stamping on. */
  align-items: end;
  gap: 0.5rem;
}

.passport-card {
  container-type: inline-size;
  padding: clamp(1rem, 2.5vw, 2rem);
  border: 0.125rem solid var(--pn-ink);
  box-shadow: 0.5rem 0.5rem 0 var(--pn-ink);
}

.sample-label {
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 0.0625rem solid currentColor;
  color: var(--on-blue-label);
}

.passport-name {
  margin-top: 0.4rem;
  font-family: var(--font-panel);
  font-size: min(3rem, 11cqi);
  line-height: var(--lh-display);
  color: var(--on-blue-display);
}

.passport-no {
  margin-top: 0.25rem;
  color: var(--field-yellow);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;
  overflow-wrap: anywhere;
}

.passport-weeks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.25rem), 1fr));
  gap: 0.35rem;
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
}

.passport-week {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  min-height: 6.5rem;
  padding: 0.5rem;
  background: var(--pn-enamel);
  color: var(--pn-ink);
  font-size: 0.8125rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.passport-week .label {
  color: var(--field-blue);
}

.stamp {
  margin-top: auto;
  padding: 0.15em 0.25em;
  border: 0.125rem double currentColor;
  color: var(--field-blue);
  font-weight: 700;
  font-size: min(0.6875rem, 2.4cqi);
  letter-spacing: 0.02em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow-wrap: normal;
  transform: rotate(-7deg);
}

.stamp-accepted {
  color: var(--color-white);
  background: var(--color-red-cta);
}

.passport-makey {
  width: 100%;
}

.rewards-ladder {
  container-type: inline-size;
}

.ladder-title {
  font-size: min(1.75rem, 8.5cqi);
  line-height: var(--lh-display);
  color: var(--field-blue);
}

.ladder {
  position: relative;
  margin: 0.75rem 0 1.25rem;
  padding: 0 0 0 1.25rem;
  border-inline-start: 0.125rem solid transparent;
  list-style: none;
}

.ladder::before {
  position: absolute;
  inset-block: 0;
  inset-inline-start: -0.125rem;
  inline-size: 0.125rem;
  background: var(--field-blue);
  transform-origin: top;
  content: '';
}

.rung {
  position: relative;
  display: grid;
  gap: 0.125rem;
  padding: 0.5rem 0;
  border-bottom: 0.0625rem solid var(--field-blue);
  line-height: 1.45;
}

.rung::before {
  position: absolute;
  inset-block-start: 0.9rem;
  inset-inline-start: -1.625rem;
  inline-size: 0.625rem;
  block-size: 0.625rem;
  border: 0.125rem solid var(--field-blue);
  background: var(--field-yellow);
  transform: rotate(-7deg);
  content: '';
}

.rung:last-child {
  border-bottom: 0;
}

.passport-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
}

@media (max-width: 58rem) {
  .passport-layout { grid-template-columns: minmax(0, 1fr); }
}

/* When two boxes fit side by side, give the warm-up its own row. */
@container (max-width: 16.4rem) {
  .passport-week:first-child { grid-column: 1 / -1; }
}

/* Phone width: the card takes the full column and Makey stands under it,
   instead of squeezing the card beside him. */
@container (max-width: 30rem) {
  .passport-pair { grid-template-columns: minmax(0, 1fr); justify-items: center; }
  .passport-card { justify-self: stretch; }
  .passport-makey { width: min(11rem, 50%) !important; }
  .passport-week { min-height: 5rem; }
}
</style>
