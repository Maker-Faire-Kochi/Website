<script setup lang="ts">
import { STEPS } from '~~/shared/mwm/schedule'

const links = {
  Register: '#register',
  Build: '#challenges',
  Document: '/makewithmakey/guide#document',
  Submit: '#submit',
}
</script>

<template>
  <section id="how" class="field field-paper" aria-labelledby="how-title">
    <div class="wrap">
      <div class="hbox" data-reveal><h2 id="how-title" class="display-2">How it works</h2></div>

      <ol class="steps" role="list" data-reveal-stagger>
        <li v-for="(s, i) in STEPS" :key="s.title" data-reveal>
          <NuxtLink
            :to="links[s.title]"
            class="step"
            :aria-labelledby="`step-title-${i}${s.title === 'Document' ? ' step-guide' : ''}`"
            :aria-describedby="`step-text-${i}`"
          >
            <span class="step-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3 :id="`step-title-${i}`" class="display-3 step-title">{{ s.title }}</h3>
            <p :id="`step-text-${i}`" class="copy step-text">{{ s.text }}</p>
            <span v-if="s.title === 'Document'" id="step-guide" class="step-guide">Read the guide</span>
            <span class="step-arrow" aria-hidden="true">↗</span>
          </NuxtLink>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(0.75rem, 2vw, 1.5rem);
  margin: clamp(1.25rem, 3vw, 2.5rem) 0 0;
  padding: 0;
  list-style: none;
}

.step {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  height: 100%;
  min-height: 2.75rem;
  padding: clamp(1rem, 2vw, 1.5rem);
  border: 0.125rem solid var(--field-blue);
  background: var(--color-white);
  box-shadow: 0.25rem 0.25rem 0 var(--field-blue);
  color: inherit;
  text-decoration: none;
}

.step-n {
  margin-bottom: 1rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid currentColor;
  background: var(--field-yellow);
  font-family: var(--font-panel);
  font-size: 1rem;
  line-height: 1;
  color: var(--field-blue);
}

.step-title {
  color: var(--field-blue);
  font-size: min(1.75rem, 10cqi);
  line-height: var(--lh-display);
  text-underline-offset: 0.18em;
}

.step-text {
  margin-top: 0.6rem;
  font-size: 1rem;
  line-height: 1.5;
}

.step-guide {
  display: inline-block;
  margin-top: 0.45rem;
  color: var(--field-blue);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.step-arrow {
  position: absolute;
  top: 0.95rem;
  right: 1.2rem;
  color: var(--field-blue);
  font-size: 1.375rem;
}

.step:is(:hover, :focus-visible) .step-title { text-decoration: underline; }

@media (max-width: 68.75rem) {
  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 33.75rem) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
