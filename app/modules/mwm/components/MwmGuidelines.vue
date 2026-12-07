<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { GUIDELINES } from '~~/shared/mwm/schedule'
</script>

<template>
  <section id="guidelines" class="field field-ink" aria-labelledby="guidelines-title">
    <div class="wrap">
      <div class="mwm-heading">
        <h2 id="guidelines-title" class="display-2 gl-title">Guidelines</h2>
        <MwmMakey scene="mwm-guidelines" />
      </div>
      <ul class="gl-list">
        <li v-for="g in GUIDELINES" :key="g.title" class="gl-card">
          <h3 class="gl-card-title">{{ g.title }}</h3>
          <ul class="gl-points">
            <li v-for="p in g.points" :key="p">{{ p }}</li>
          </ul>
        </li>
      </ul>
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

.gl-title {
  color: var(--field-yellow);
}

.gl-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(22rem, 100%), 1fr));
  gap: clamp(1rem, 2vw, 1.5rem);
  margin: clamp(2rem, 4vw, 3rem) 0 0;
  padding: 0;
  list-style: none;
}

.gl-card {
  container-type: inline-size;
  padding: 1.25rem 1.25rem 1.5rem;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top: 4px solid var(--field-yellow);
}

.gl-card-title {
  margin: 0 0 0.9rem;
  font-family: var(--font-panel);
  font-weight: 400;
  font-size: min(1.5rem, 8cqi);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--field-yellow);
}

.gl-points {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 1rem;
  line-height: 1.55;
}

.gl-points li + li {
  margin-top: 0.5rem;
}
</style>
