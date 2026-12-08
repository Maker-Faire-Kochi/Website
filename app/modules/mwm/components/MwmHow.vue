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
  display: block;
  height: 100%;
  min-height: 2.75rem;
  padding: 1rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  color: inherit;
  text-decoration: none;
}

.step-n {
  display: inline-block;
  margin-right: 0.5rem;
  font-family: var(--font-panel);
  font-size: 1rem;
  line-height: 1;
  color: var(--field-blue);
}

.step-title {
  display: inline;
  color: var(--field-blue);
  font-size: min(1.625rem, 8cqi);
  line-height: var(--lh-display);
  text-decoration: underline;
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

.step:hover {
  border-color: var(--field-blue);
  box-shadow: inset 0 -0.1875rem var(--field-blue);
}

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
