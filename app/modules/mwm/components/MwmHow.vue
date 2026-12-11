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
  --how-gap: clamp(0.75rem, 2vw, 1.5rem);
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--how-gap);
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
  color: inherit;
  text-decoration: none;
}

/* The card's blue offset is a plate under it (not a box-shadow), so lifting and pressing the
   card is a transform over a plate that stays put. */
.steps > li { position: relative; }
.steps > li::before {
  position: absolute;
  inset: 0;
  translate: 0.25rem 0.25rem;
  background: var(--field-blue);
  content: '';
}

/* The route from one step to the next: a dashed blue rule across the gap. */
.steps > li:not(:last-child)::after {
  position: absolute;
  top: 2.1rem;
  left: calc(100% + 0.25rem);
  width: calc(var(--how-gap) - 0.25rem);
  height: 0.125rem;
  background: repeating-linear-gradient(90deg, var(--field-blue) 0 0.3rem, transparent 0.3rem 0.5rem);
  transform-origin: 0 50%;
  content: '';
}

.step:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.375rem; }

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

  .steps > li:nth-child(even)::after { display: none; }
}

@media (max-width: 33.75rem) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }

  .steps > li:not(:last-child)::after {
    display: block;
    top: calc(100% + 0.25rem);
    left: 2rem;
    width: 0.125rem;
    height: calc(var(--how-gap) - 0.25rem);
    background: repeating-linear-gradient(180deg, var(--field-blue) 0 0.3rem, transparent 0.3rem 0.5rem);
    transform-origin: 50% 0;
  }
}
</style>

<style>
/*
 * Motion (root state + reduced motion). The step's route rule draws in after its card rises
 * (useReveal on the landing), and a card lifts off its plate on hover/focus, presses flat into it
 * when clicked; the arrow nudges toward where the link goes.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-landing #how .steps > li[data-reveal-state='pending']::after { transform: scale(0); }
  html[data-motion='running'] .mwm-landing #how .steps > li[data-reveal-state='entered']::after {
    animation: how-route 380ms var(--ease-out) calc(var(--mwm-reveal-delay, 0ms) + 260ms) backwards;
  }

  html[data-motion='running'] #how .step,
  html[data-motion='running'] #how .step-arrow { transition: translate 160ms var(--ease-out); }
  html[data-motion='running'] #how .step:focus-visible { translate: -0.1875rem -0.1875rem; }
  html[data-motion='running'] #how .step:focus-visible .step-arrow { translate: 0.15rem -0.15rem; }
  html[data-motion='running'] #how .step:active { translate: 0.25rem 0.25rem; transition-duration: 60ms; }

  @media (hover: hover) {
    html[data-motion='running'] #how .step:hover { translate: -0.1875rem -0.1875rem; }
    html[data-motion='running'] #how .step:hover .step-arrow { translate: 0.15rem -0.15rem; }
    html[data-motion='running'] #how .step:hover:active { translate: 0.25rem 0.25rem; }
  }
}

@keyframes how-route {
  from { transform: scale(0); }
  to { transform: scale(1); }
}
</style>
