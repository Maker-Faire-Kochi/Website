<script setup lang="ts">
import { STEPS } from '~~/shared/mwm/schedule'
</script>

<template>
  <section id="how" class="field field-paper" aria-labelledby="how-title">
    <div class="wrap">
      <h2 id="how-title" class="display-2">How it works</h2>

      <ol class="steps">
        <li v-for="(s, i) in STEPS" :key="s.title" class="step">
          <span class="step-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
          <h3 class="display-3 step-title">{{ s.title }}</h3>
          <p class="copy step-text">
            {{ s.text }}
            <NuxtLink v-if="s.title === 'Document'" to="/makewithmakey/guide#document">Read the guide</NuxtLink>
          </p>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(1.5rem, 3vw, 2.5rem);
  margin: clamp(2rem, 4vw, 3.5rem) 0 0;
  padding: 0;
  list-style: none;
}

.step {
  padding-top: 1rem;
  border-top: 3px solid var(--pn-ink);
}

.step-n {
  display: block;
  font-family: var(--font-panel);
  font-size: clamp(2.5rem, 4vw, 3.5rem);
  line-height: 1;
  color: var(--field-blue);
}

.step-title {
  margin-top: 0.75rem;
}

.step-text {
  margin-top: 0.6rem;
  font-size: 1rem;
  line-height: 1.6;
}

.step-text a {
  color: var(--focus-ring);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

@media (max-width: 1100px) {
  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 540px) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
