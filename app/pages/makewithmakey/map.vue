<script setup lang="ts">
import KeralaDistrictMap, { type DistrictCount } from '~/modules/mwm/components/KeralaDistrictMap.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { KERALA_DISTRICTS } from '~~/shared/mwm/places'

definePageMeta({ layout: 'form' })
useSeoMeta({ title: 'Maker map · Make with Makey', description: 'See participant and published build counts across Kerala and beyond.' })

const { data, error, status, refresh } = useLazyFetch<{ districts: DistrictCount[] }>('/api/mwm/map', { credentials: 'omit' })
const loading = computed(() => !data.value && status.value !== 'error')
const districts = computed(() => data.value?.districts ?? KERALA_DISTRICTS.map(district => ({
  district, participants: null, entries: null,
})))
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Maker map</h1></div>
        <p class="copy">See participant totals and published builds by district. Participant totals include makers who opt into map counts or public listing.</p>
        <div class="sheet-actions">
          <NuxtLink to="/makewithmakey/submit" class="key key-red">Submit a build</NuxtLink>
        </div>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="District counts">
      <div class="wrap">
        <p class="visually-hidden" role="status">{{ loading ? 'Loading district counts…' : '' }}</p>
        <div class="sheet-columns" :aria-busy="loading">
          <div class="map-column">
            <KeralaDistrictMap v-if="data" :districts="data.districts" />
            <div v-else class="map-skeleton" :class="{ 'is-unavailable': !loading }" aria-hidden="true">
              <div class="map-skeleton-controls">
                <LoadingSkeleton :width="8" :height="1" />
                <LoadingSkeleton shape="block" :width="9" :height="2.75" />
              </div>
              <LoadingSkeleton :width="9" :height="1.5" />
              <LoadingSkeleton shape="block" class="map-skeleton-image" />
            </div>
            <div v-if="error" class="map-error">
              <p role="alert">District counts are temporarily unavailable.</p>
              <button type="button" class="key key-red request-key" :disabled="status === 'pending'"
                :aria-busy="status === 'pending'" @click="refresh({ dedupe: 'defer' })">Retry</button>
            </div>
          </div>
          <table class="district-counts" :class="{ 'is-unavailable': !loading && !data }" :aria-hidden="!data || undefined">
            <caption>Participants and accepted builds by district</caption>
            <colgroup><col class="district-name" /><col span="2" /></colgroup>
            <thead><tr><th scope="col">District</th><th scope="col">Participants</th><th scope="col">Builds</th></tr></thead>
            <tbody>
              <tr v-for="row in districts" :key="row.district">
                <th scope="row">{{ row.district }}</th>
                <td><LoadingSkeleton v-if="!data" :width="1.25" />{{ row.participants }}</td>
                <td><LoadingSkeleton v-if="!data" :width="1.25" />{{ row.entries }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.map-column { display: grid; min-width: 0; }
.map-column > * { grid-area: 1 / 1; }
.map-skeleton { display: grid; gap: 0.75rem; }
.map-skeleton-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 0.75rem; }
.map-skeleton-image { width: min(100%, 30rem); aspect-ratio: 422 / 580; }
.is-unavailable { visibility: hidden; }
.map-error {
  z-index: 1;
  align-self: start;
  justify-self: start;
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  padding: 1rem;
  border: 0.0625rem solid var(--pn-ink);
  background: var(--pn-enamel);
}
.district-counts { width: 100%; table-layout: fixed; border-collapse: collapse; overflow-wrap: anywhere; }
.district-name { width: 46%; }
.district-counts caption { text-align: left; font-weight: 700; padding-bottom: 0.5rem; }
.district-counts :is(th, td) { padding: 0.55rem 0.25rem; border-bottom: 0.0625rem solid var(--color-hairline); }
.district-counts th:first-child { text-align: left; }
.district-counts :is(th, td):not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
.district-counts .loading-skeleton { margin-inline-start: auto; }
</style>
