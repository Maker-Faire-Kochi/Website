<script setup lang="ts">
import MwmMakey from './MwmMakey.vue'
import { BUILD_DAYS, HOST_KIT } from '~~/shared/mwm/schedule'
import { BUILDATHON } from '~~/shared/mwm/types'

const cities = BUILDATHON.filter((b) => b.value !== 'online').map((b) => b.label).join(' and ')
const isOff = (event: string) => event.startsWith('No ')
</script>

<template>
  <section id="build-days" class="field field-blue" aria-labelledby="bd-title">
    <div class="wrap">
      <div class="bd-head">
        <div class="hbox"><h2 id="bd-title" class="display-2">Build days</h2></div>
        <p class="copy bd-lede">In person, on Saturdays, in {{ cities }}. Everything else happens online.</p>
        <MwmMakey scene="mwm-builddays" />
      </div>

      <table class="mwm-table bd-table">
        <caption class="visually-hidden">Build days in {{ cities }}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">What</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in BUILD_DAYS" :key="d.iso" :class="{ 'is-off': isOff(d.event) }">
            <th scope="row"><time :datetime="d.iso">{{ d.date }}</time></th>
            <td data-label="What" class="bd-event">{{ d.event }}</td>
            <td data-label="Details">{{ d.what }}</td>
          </tr>
        </tbody>
      </table>

      <p class="bd-host"><strong>Host a build day.</strong> {{ HOST_KIT }}</p>
    </div>
  </section>
</template>

<style scoped src="./mwm-table.css"></style>
<style scoped>
.field-blue {
  --mwm-rule: rgba(255, 255, 255, 0.3);
}

.bd-head {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 1.25rem clamp(2rem, 5vw, 5rem);
  align-items: end;
  margin-bottom: clamp(2rem, 4vw, 3rem);
}

.bd-lede {
  color: var(--on-blue-label);
}

.bd-table {
  border-color: var(--field-yellow);
}

.bd-table thead th {
  color: var(--on-blue-label);
}

.bd-table tbody th {
  width: 9rem;
  font-family: var(--font-panel);
  font-weight: 400;
  color: var(--field-yellow);
  white-space: nowrap;
}

.bd-event {
  width: 30%;
  font-weight: 700;
}

/* The Christmas Saturday: no build day, so it reads quieter. */
.is-off th,
.is-off td {
  color: var(--on-blue-label);
  font-weight: 400;
}

.is-off .bd-event {
  font-style: italic;
}

.bd-host {
  margin-top: clamp(2rem, 4vw, 3rem);
  max-width: 62ch;
  padding-top: 1rem;
  border-top: 2px solid var(--field-yellow);
  font-size: 1.0625rem;
  line-height: 1.6;
}

@media (max-width: 900px) {
  .bd-head {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .bd-table tbody th,
  .bd-event {
    width: auto;
  }
}
</style>
