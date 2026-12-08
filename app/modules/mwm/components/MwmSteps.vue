<script lang="ts">
import { defineComponent, h, ref } from 'vue'
import { useReveal } from '~/composables/useReveal'

// The forms appear after the account check. Mount the observer with the fields.
export const MwmFormSections = defineComponent({
  setup(_, { slots, expose }) {
    const form = ref<HTMLFormElement | null>(null)
    expose({ form })
    useReveal(form, {
      selector: [
        '.at-section-head',
        '.at-section-body > :not(.register-profile-fields, .submit-summary)',
        '.register-field-grid > .at-field',
        '.submit-summary > div',
      ].join(', '),
      stagger: '.at-section-body, .register-field-grid, .submit-summary',
    })
    return () => h('form', { ref: form, class: 'mwm-form-sections' }, slots.default?.())
  },
})
</script>

<script setup lang="ts">
/** Where the visitor is in a flow: done steps are ticked, the current one is the blue tile. */
defineProps<{ steps: readonly string[], current: number, label: string }>()
</script>

<template>
  <div class="mwm-stepper">
    <ol class="mwm-steps" role="list" :aria-label="label" :style="{ '--mwm-step-count': steps.length }">
      <li v-for="(step, i) in steps" :key="step" :class="{ 'is-done': i < current, 'is-current': i === current }"
        :aria-current="i === current ? 'step' : undefined">
        <span class="mwm-step-n" aria-hidden="true">{{ i + 1 }}</span>
        <span v-if="i < current" class="mwm-step-tick" aria-hidden="true">✓</span>
        <span class="mwm-step-label">{{ step }}<span v-if="i < current" class="visually-hidden"> (done)</span></span>
      </li>
    </ol>
    <p v-if="steps[current]" class="mwm-step-caption" aria-hidden="true">Step {{ current + 1 }} of {{ steps.length }} · {{ steps[current] }}</p>
  </div>
</template>

<style scoped>
.mwm-stepper {
  container: mwm-steps / inline-size;
  margin-bottom: clamp(1.5rem, 4vw, 2.5rem);
}

.mwm-steps {
  display: grid;
  grid-template-columns: repeat(var(--mwm-step-count), minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: none;
}

.mwm-steps li {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.25rem;
  padding: 0.5rem 0.9rem;
  font-weight: 600;
  color: var(--pn-label);
  background: var(--color-white);
  border: 2px solid var(--pn-rule, var(--pn-ink));
}

.mwm-steps li.is-done { color: var(--pn-ink); border-color: var(--pn-ink); }

.mwm-steps li.is-current {
  color: var(--on-blue);
  background: color-mix(in srgb, var(--field-blue) 83%, white);
  border-color: var(--field-blue);
  /* Its own stacking context, so the solid fill (::before, z-index -1) paints
     over this lighter ground instead of behind it. */
  isolation: isolate;
}

.mwm-steps li.is-current::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--field-blue);
  transform: scaleX(1);
  transform-origin: left;
}

.mwm-step-n,
.mwm-step-tick {
  font-family: var(--font-panel);
  font-size: 1.25rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.is-done .mwm-step-n,
.mwm-step-caption { display: none; }

@container mwm-steps (width < 36rem) {
  .mwm-steps { gap: 0.25rem; }

  .mwm-steps li {
    justify-content: center;
    min-height: 2rem;
    gap: 0.25rem;
    padding: 0.125rem 0.25rem;
  }

  .is-done .mwm-step-n { display: inline; }
  .mwm-step-n, .mwm-step-tick { font-size: 0.875rem; }

  .mwm-step-label {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .mwm-step-caption {
    display: block;
    margin: 0.25rem 0 0;
    color: var(--pn-label);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1rem;
  }
}
</style>

<style>
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .mwm-steps .is-current::before {
    animation: mwm-step-fill 260ms var(--ease-out, ease-out);
  }
  html[data-motion='running'] .mwm-steps .mwm-step-tick {
    animation: mwm-step-tick 240ms var(--ease-out, ease-out);
  }
  html[data-motion='running'] .mwm-form-sections [data-reveal-state='pending']:not(:focus-within) {
    opacity: 0;
  }
  html[data-motion='running'] .mwm-form-sections [data-reveal-state='entered']:not(:focus-within) {
    animation: mwm-field-rise 300ms var(--ease-out, ease-out) min(160ms, calc(28ms * var(--reveal-i, 0))) backwards;
  }
  html[data-motion='running'] :is(.register-sheet, .submit-sheet) :is(.register-field-error, .submit-error) {
    animation: mwm-field-rise 180ms var(--ease-out, ease-out) backwards;
  }
}

@keyframes mwm-step-fill { from { transform: scaleX(0.12); } }
@keyframes mwm-step-tick { from { opacity: 0; transform: scale(0.65); } }
@keyframes mwm-field-rise { from { opacity: 0; transform: translateY(0.4rem); } }
</style>
