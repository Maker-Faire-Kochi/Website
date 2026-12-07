<script setup lang="ts">
/** Where the visitor is in a flow: done steps are ticked, the current one is the blue tile. */
defineProps<{ steps: readonly string[], current: number, label: string }>()
</script>

<template>
  <ol class="mwm-steps" :aria-label="label">
    <li v-for="(step, i) in steps" :key="step" :class="{ 'is-done': i < current, 'is-current': i === current }"
      :aria-current="i === current ? 'step' : undefined">
      <span class="mwm-step-n" aria-hidden="true">{{ i < current ? '✓' : String(i + 1).padStart(2, '0') }}</span>
      <span>{{ step }}<span v-if="i < current" class="visually-hidden"> (done)</span></span>
    </li>
  </ol>
</template>

<style scoped>
.mwm-steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  gap: 0.5rem;
  margin: 0 0 clamp(1.5rem, 4vw, 2.5rem);
  padding: 0;
  list-style: none;
  counter-reset: none;
}

.mwm-steps li {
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
  background: var(--field-blue);
  border-color: var(--field-blue);
}

.mwm-step-n {
  font-family: var(--font-panel);
  font-size: 1.25rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
</style>
