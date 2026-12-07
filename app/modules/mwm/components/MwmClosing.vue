<script setup lang="ts">
import { EVENT } from '~/composables/useCountdown'
import { SPRINT_NAME } from '~~/shared/mwm/schedule'
import { useMwmConfig } from '../composables/useMwmConfig'

const mwm = useMwmConfig()
</script>

<template>
  <section class="field field-blue closing" aria-labelledby="closing-title">
    <div class="wrap closing-in">
      <div>
        <h2 id="closing-title" class="display-3 closing-title">{{ SPRINT_NAME }} leads into Maker Faire Kochi</h2>
        <p class="copy closing-text">
          <time :datetime="EVENT.rangeStart.iso">{{ EVENT.rangeStart.label }}</time>–<time :datetime="EVENT.rangeEnd.iso">{{ EVENT.rangeEnd.label }}</time>,
          {{ EVENT.venueLabel }}, {{ EVENT.place }}. {{ EVENT.admissionLabel }}.
        </p>
      </div>
      <div class="closing-keys">
        <a v-if="mwm.chatUrl" :href="mwm.chatUrl" class="key" target="_blank" rel="noopener">
          Join the community chat<span class="visually-hidden"> (opens in a new tab)</span>
        </a>
        <a href="/" class="key">Maker Faire Kochi home</a>
        <a href="/interestform" class="key">Interest</a>
        <a href="/volunteer" class="key">Volunteer</a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.closing {
  padding: clamp(3rem, 6vw, 4.5rem) 0;
}

.closing-in {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem 3rem;
}

.closing-title {
  max-width: 24ch;
  color: var(--field-yellow);
}

.closing-text {
  margin-top: 0.75rem;
  color: var(--on-blue-label);
}

.closing-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.closing-keys .key {
  color: var(--on-blue);
}
</style>
