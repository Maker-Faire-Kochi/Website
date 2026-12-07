<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { EVENT } from '~/composables/useCountdown'
import { AWARDS, REMIX_BONUS, REWARDS, RUBRIC, SPRINT_NAME } from '~~/shared/mwm/schedule'
</script>

<template>
  <section id="rewards" class="field field-yellow" aria-labelledby="rewards-title">
    <div class="wrap">
      <div class="mwm-heading">
        <h2 id="rewards-title" class="display-2">Rewards and judging</h2>
        <MwmMakey scene="mwm-rewards" />
      </div>

      <div class="rw-grid">
        <div>
          <h3 class="display-3 rw-sub">The ladder</h3>
          <ol class="ladder">
            <li v-for="(r, i) in REWARDS" :key="r.milestone" class="rung" :class="{ 'is-top': i === REWARDS.length - 1 }">
              <span class="rung-n" aria-hidden="true">{{ i + 1 }}</span>
              <span class="rung-body">
                <span class="rung-k">{{ r.milestone }}</span>
                <span class="rung-v">{{ r.reward }}</span>
              </span>
            </li>
          </ol>
          <p class="rw-claim">
            Stickers, passes and prizes are claimed in person at Maker Faire Kochi,
            <time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time>,
            in the {{ SPRINT_NAME }} zone.
          </p>
        </div>

        <div>
          <h3 class="display-3 rw-sub">Awards</h3>
          <ul class="awards">
            <li v-for="a in AWARDS" :key="a.title" class="award">
              <h4 class="award-title">{{ a.title }}</h4>
              <p>{{ a.text }}</p>
            </li>
          </ul>

          <h3 id="rubric-title" class="display-3 rw-sub rw-rubric-title">How builds are judged</h3>
          <ul class="rubric" aria-labelledby="rubric-title">
            <li v-for="r in RUBRIC" :key="r.criterion" class="crit">
              <span class="crit-k">{{ r.criterion }}</span>
              <span class="crit-v">{{ r.weight }}%</span>
              <span class="crit-bar" aria-hidden="true"><span :style="{ width: `${r.weight}%` }" /></span>
            </li>
          </ul>
          <p class="rw-remix">
            <strong>Remix bonus, +{{ REMIX_BONUS }}:</strong> one build that combines the goals of two challenges.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mwm-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

@media (max-width: 900px) {
  .mwm-heading { display: block; }
}

.rw-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(2.5rem, 5vw, 5rem);
  margin-top: clamp(2rem, 4vw, 3.5rem);
}

.rw-sub {
  margin-bottom: 1.25rem;
  color: var(--field-blue);
}

.rw-rubric-title {
  margin-top: clamp(2.5rem, 5vw, 3.5rem);
}

.ladder {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 2px solid var(--field-blue);
}

.rung {
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr);
  gap: 1rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid rgba(43, 25, 217, 0.35);
}

.rung-n {
  font-family: var(--font-panel);
  font-size: 1.75rem;
  line-height: 1;
  color: var(--field-blue);
}

.rung-body {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.rung-k {
  font-weight: 700;
  font-size: 1rem;
  line-height: 1.4;
}

.rung-v {
  font-size: 1rem;
  line-height: 1.5;
}

.rung.is-top {
  margin-top: 0.5rem;
  padding: 1rem;
  background: var(--field-blue);
  color: var(--on-blue);
  border-bottom: 0;
}

.rung.is-top .rung-n {
  color: var(--field-yellow);
}

.rw-claim,
.rw-remix {
  margin-top: 1.5rem;
  max-width: 52ch;
  padding-top: 1rem;
  border-top: 2px solid var(--field-blue);
  font-size: 1rem;
  line-height: 1.55;
}

.awards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.award {
  padding: 1rem;
  background: var(--pn-enamel);
  border: 2px solid var(--pn-ink);
}

.award-title {
  margin: 0 0 0.4rem;
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 1.0625rem;
  line-height: 1.35;
}

.award p {
  margin: 0;
  font-size: 1rem;
  line-height: 1.5;
}

.rubric {
  margin: 0;
  padding: 0;
  list-style: none;
}

.crit {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.4rem 1rem;
  padding: 0.75rem 0;
}

.crit-k {
  font-size: 1rem;
  line-height: 1.45;
}

.crit-v {
  font-family: var(--font-panel);
  font-size: 1.25rem;
  line-height: 1.2;
  color: var(--field-blue);
}

/* The bar is the weight's share of the whole score (all weights add up to 100). */
.crit-bar {
  grid-column: 1 / -1;
  height: 0.6rem;
  background: rgba(43, 25, 217, 0.15);
}

.crit-bar span {
  display: block;
  height: 100%;
  background: var(--field-blue);
}

@media (max-width: 900px) {
  .rw-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 540px) {
  .awards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
