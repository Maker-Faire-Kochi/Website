<script setup lang="ts">
import KeralaDistrictMap, { type DistrictCount } from '~/modules/mwm/components/KeralaDistrictMap.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'

definePageMeta({ layout: 'form' })
useSeoMeta({ title: 'Maker map · Make with Makey', description: 'See participant and published build counts across Kerala and beyond.' })

const { data, error, status, refresh } = await useFetch<{ districts: DistrictCount[] }>('/api/mwm/map', { credentials: 'omit' })
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Maker map</h1></div>
        <p class="copy">See how many makers opted into public listing and how many accepted builds are published in each district.</p>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="District counts">
      <div class="wrap">
        <p v-if="status === 'pending'" role="status">Loading district counts…</p>
        <div v-else-if="error" role="alert">
          <p>District counts are temporarily unavailable.</p>
          <button type="button" class="key key-red" @click="refresh()">Retry</button>
        </div>
        <div v-else-if="data" class="sheet-columns">
          <KeralaDistrictMap :districts="data.districts" />
          <table class="district-counts">
            <caption>Participants and accepted builds by district</caption>
            <thead><tr><th scope="col">District</th><th scope="col">Participants</th><th scope="col">Builds</th></tr></thead>
            <tbody>
              <tr v-for="row in data.districts" :key="row.district">
                <th scope="row">{{ row.district }}</th><td>{{ row.participants }}</td><td>{{ row.entries }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.district-counts { width: 100%; border-collapse: collapse; overflow-wrap: anywhere; }
.district-counts caption { text-align: left; font-weight: 700; padding-bottom: 0.5rem; }
.district-counts :is(th, td) { padding: 0.55rem 0.25rem; border-bottom: 0.0625rem solid var(--color-hairline); }
.district-counts th:first-child { text-align: left; }
.district-counts :is(th, td):not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
</style>
