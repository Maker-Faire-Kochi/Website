<script setup lang="ts">
import { REWARDS } from '~~/shared/mwm/schedule'
</script>

<template>
  <section id="rewards" class="field field-yellow" aria-labelledby="rewards-title">
    <div class="wrap">
      <h2 id="rewards-title" class="display-2">Rewards</h2>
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
      <NuxtLink to="/makewithmakey/guide#judging" class="key">How builds are judged</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.rw-sub {
  margin-block: clamp(2rem, 4vw, 3.5rem) 1.25rem;
  color: var(--field-blue);
}

.ladder {
  max-width: 44rem;
  margin: 0 0 1.5rem;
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

</style>
