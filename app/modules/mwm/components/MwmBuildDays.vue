<script setup lang="ts">
import { BUILD_DAYS, HOST_KIT } from '~~/shared/mwm/schedule'
import { BUILDATHON } from '~~/shared/mwm/types'
import KeralaDistrictMap from './KeralaDistrictMap.vue'

const districts = { kochi: 'Ernakulam', calicut: 'Kozhikode' } as const
const inPerson = BUILDATHON.filter((b) => b.value !== 'online')
const cities = inPerson.map((b) => b.label).join(' and ')
const buildCities = Object.fromEntries(inPerson.map((b) => [districts[b.value], b.label]))
const isOff = (event: string) => event.startsWith('No ')
</script>

<template>
  <section id="build-days" class="field field-paper" aria-labelledby="bd-title">
    <div class="wrap bd-layout">
      <div class="bd-map">
        <div class="hbox" data-reveal><h2 id="bd-title" class="display-2">Where</h2></div>
        <KeralaDistrictMap :build-cities="buildCities" />
        <NuxtLink to="/makewithmakey/map" class="key" data-reveal>Explore the maker map</NuxtLink>
      </div>

      <div class="bd-schedule">
        <h3 id="bd-schedule-title" class="display-3 bd-schedule-title" data-reveal>Build days</h3>
        <p class="copy bd-lede" data-reveal>In person, on Saturdays, in {{ cities }}. Everything else happens online.</p>
        <table class="bd-table" role="table" aria-labelledby="bd-schedule-title">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Date</th>
              <th scope="col" role="columnheader">What</th>
              <th scope="col" role="columnheader">Details</th>
            </tr>
          </thead>
          <tbody role="rowgroup" data-reveal-stagger>
            <tr v-for="d in BUILD_DAYS" :key="d.iso" role="row" data-reveal :class="{ 'is-off': isOff(d.event) }">
              <th scope="row" role="rowheader"><time :datetime="d.iso">{{ d.date }}</time></th>
              <td role="cell" class="bd-event"><span class="bd-cell-label" aria-hidden="true">What</span>{{ d.event }}</td>
              <td role="cell"><span class="bd-cell-label" aria-hidden="true">Details</span>{{ d.what }}</td>
            </tr>
          </tbody>
        </table>
        <p class="bd-host" data-reveal><strong>Host a build day.</strong> {{ HOST_KIT }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bd-layout {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  align-items: start;
  gap: clamp(1.75rem, 5vw, 4rem);
}

.bd-map {
  display: grid;
  gap: 0.75rem;
}

.bd-map .key {
  justify-self: start;
}

.bd-schedule {
  container-type: inline-size;
}

.bd-schedule-title {
  font-size: min(2rem, 9cqi);
  line-height: var(--lh-display);
  color: var(--field-blue);
}

.bd-lede {
  margin-block: 0.75rem 1rem;
}

.bd-table {
  width: 100%;
  border-collapse: collapse;
  border-block: 0.125rem solid var(--pn-ink);
  font-family: var(--font-readout);
  font-size: 1rem;
  line-height: 1.45;
  text-align: left;
  overflow-wrap: anywhere;
}

.bd-table tbody th { white-space: nowrap; }

.bd-table :is(th, td) {
  padding: 0.65rem 1rem 0.65rem 0;
  vertical-align: top;
  border-block-start: 0.0625rem solid var(--color-hairline);
}

.bd-table :is(th, td):last-child {
  padding-inline-end: 0;
}

.bd-table thead th,
.bd-cell-label {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pn-label);
}

.bd-table tbody th {
  color: var(--field-blue);
}

.bd-cell-label { display: none; }

.bd-event { width: 27%; font-weight: 700; }

.is-off :is(th, td) { color: var(--pn-label); font-weight: 400; }
.is-off .bd-event { font-style: italic; }

.bd-host {
  margin-top: 1rem;
  max-width: 62ch;
  font-size: 1rem;
  line-height: 1.55;
}

@media (max-width: 44rem) {
  .bd-layout { grid-template-columns: minmax(0, 1fr); }
}

@container (max-width: 34rem) {
  /* Keep column headers available to screen readers when the cells stack. */
  .bd-table thead {
    position: absolute;
    width: 0.0625rem;
    height: 0.0625rem;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .bd-table,
  .bd-table tbody,
  .bd-table tr,
  .bd-table tbody :is(th, td) {
    display: block;
  }

  .bd-table tbody tr {
    padding-block: 0.65rem;
    border-block-start: 0.0625rem solid var(--color-hairline);
  }

  .bd-table tbody tr:first-child {
    border-block-start: 0;
  }

  .bd-table tbody :is(th, td) {
    padding: 0;
    border: 0;
  }

  .bd-table td {
    margin-top: 0.3rem;
  }

  .bd-event { width: auto; }

  .bd-cell-label {
    display: block;
    font-style: normal;
  }
}
</style>
