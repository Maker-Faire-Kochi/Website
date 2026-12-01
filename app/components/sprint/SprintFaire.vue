<script setup lang="ts">
import { EVENT } from '~/composables/useCountdown'
</script>

<template>
  <section id="faire" class="field field-yellow screen" aria-labelledby="faire-title">
    <div class="wrap faire-grid">
      <div class="faire-head">
        <p class="label faire-eyebrow">09 · On to the Faire</p>
        <h2 id="faire-title" class="display faire-title">Maker Faire Kochi</h2>
      </div>

      <div class="faire-body">
        <p class="lede faire-lede">
          {{ EVENT.rangeStart.label }}–{{ EVENT.rangeEnd.label }} · {{ EVENT.venueLabel }}, {{ EVENT.place }}.
        </p>
        <p class="copy faire-copy">
          Bring your sprint build, claim your Maker Passport stickers, badges, and T-shirt in person, and show what you made alongside makers from across Kerala.
        </p>

        <div class="faire-actions">
          <NuxtLink to="/interestform" class="key key-red">Get Involved at the Faire</NuxtLink>
          <NuxtLink to="/" class="key">Main Maker Faire site</NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.faire-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  column-gap: clamp(2rem, 5vw, 5rem);
  align-items: end;
}

.faire-head {
  container-type: inline-size;
}

.faire-eyebrow {
  color: var(--pn-ink);
  margin-bottom: 0.5rem;
}

.faire-title {
  font-size: min(6.5rem, 15cqi);
}

.faire-lede {
  color: var(--field-blue);
}

.faire-copy {
  margin-top: 1rem;
}

.faire-actions {
  margin-top: 1.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

@media (max-width: 900px) {
  .faire-grid {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 1.5rem;
  }
}
</style>
