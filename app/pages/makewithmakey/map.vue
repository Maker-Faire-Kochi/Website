<script setup lang="ts">
import { SPRINT_WEEKS } from '~~/shared/sprint/constants'

definePageMeta({ layout: 'sprint-sheet' })

useSeoMeta({
  title: 'Maker Map — Make with Makey · Maker Faire Kochi',
  description: 'Explore accepted, publicly consented Make with Makey builds across Kerala districts and beyond.',
})

interface MapEntry {
  id: string
  week: 0 | 1 | 2 | 3 | 4
  projectTitle: string
  summary: string
  city: string
  district: string
  teamName: string | null
  leadName: string
  leadHandle: string
  acceptedAt: string
}

const { data } = await useFetch<{
  totalAccepted: number
  districts: { district: string, count: number }[]
  entries: MapEntry[]
}>('/api/sprint/map', {
  default: () => ({ totalAccepted: 0, districts: [], entries: [] }),
})

const selectedWeek = ref<number | 'all'>('all')
const selectedDistrict = ref<string | null>(null)

const filteredEntries = computed(() => {
  return (data.value?.entries ?? []).filter((e) => {
    if (selectedWeek.value !== 'all' && e.week !== selectedWeek.value) return false
    if (selectedDistrict.value && e.district !== selectedDistrict.value) return false
    return true
  })
})

const districtCounts = computed(() => {
  const map: Record<string, number> = {}
  for (const e of data.value?.entries ?? []) {
    if (selectedWeek.value !== 'all' && e.week !== selectedWeek.value) continue
    map[e.district] = (map[e.district] ?? 0) + 1
  }
  return map
})
</script>

<template>
  <div class="map-page">
    <section class="field field-yellow map-hero">
      <div class="wrap map-hero-in">
        <div>
          <p class="label">Make with Makey · Public Directory</p>
          <h1 class="display">Maker Map</h1>
        </div>
        <p class="lede map-lede">
          Accepted, publicly listed builds shown at city and district level only.
        </p>
      </div>
    </section>

    <section class="field field-paper map-body">
      <div class="wrap">
        <div class="filter-bar" role="group" aria-label="Filter by challenge week">
          <button
            type="button"
            class="chip"
            :class="{ 'is-active': selectedWeek === 'all' }"
            @click="selectedWeek = 'all'"
          >
            All weeks ({{ data?.totalAccepted ?? 0 }})
          </button>
          <button
            v-for="w in SPRINT_WEEKS"
            :key="w.week"
            type="button"
            class="chip"
            :class="{ 'is-active': selectedWeek === w.week }"
            @click="selectedWeek = w.week"
          >
            {{ w.label }}
          </button>
          <button
            v-if="selectedDistrict"
            type="button"
            class="chip"
            @click="selectedDistrict = null"
          >
            Clear district: {{ selectedDistrict }} ×
          </button>
        </div>

        <div class="map-layout">
          <div class="map-svg-col">
            <SprintKeralaDistrictMap
              :selected-district="selectedDistrict"
              :counts="districtCounts"
              @select="(d) => selectedDistrict = d"
            />
          </div>

          <div class="map-list-col">
            <h2 class="display-3">
              {{ selectedDistrict ? `Builds in ${selectedDistrict}` : 'Accepted builds' }}
            </h2>

            <p v-if="filteredEntries.length === 0" class="map-empty">
              No builds have been accepted yet.
            </p>

            <ol v-else class="entry-list">
              <li v-for="entry in filteredEntries" :key="entry.id" class="entry-card">
                <div class="entry-top">
                  <span class="label">Week {{ entry.week }} · {{ entry.city }}, {{ entry.district }}</span>
                </div>
                <h3 class="display-3 entry-title">
                  <NuxtLink :to="`/makewithmakey/entry/${entry.id}`">{{ entry.projectTitle }}</NuxtLink>
                </h3>
                <p class="entry-summary">{{ entry.summary }}</p>
                <div class="entry-foot">
                  <span>By {{ entry.teamName || entry.leadName }}</span>
                  <NuxtLink :to="`/makewithmakey/entry/${entry.id}`" class="entry-link">View entry</NuxtLink>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.map-hero {
  padding: clamp(3rem, 7vw, 5.5rem) 0;
}

.map-hero-in {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 1.5rem;
  align-items: end;
}

.map-lede {
  color: var(--field-blue);
}

.map-body {
  padding: 2.5rem 0 5rem;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding-bottom: 1.5rem;
  border-bottom: 2px solid var(--pn-ink);
}

.chip.is-active {
  background: var(--field-blue);
  color: var(--field-yellow);
  border-color: var(--field-blue);
}

.map-layout {
  margin-top: 2rem;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 2.5rem;
  align-items: start;
}

.map-empty {
  margin-top: 1.25rem;
  padding: 1.5rem;
  border: 2px dashed var(--pn-ink);
  font-weight: 600;
  color: var(--pn-label);
}

.entry-list {
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 1.25rem;
}

.entry-card {
  padding: 1.5rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
}

.entry-title {
  margin-top: 0.45rem;
}

.entry-title a {
  text-decoration: underline;
  text-underline-offset: 0.15em;
}

.entry-summary {
  margin-top: 0.65rem;
  font-size: 0.98rem;
  line-height: 1.55;
  color: var(--pn-label);
}

.entry-foot {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--color-hairline);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
}

.entry-link {
  font-weight: 700;
  color: var(--field-blue);
  text-decoration: underline;
}

@media (max-width: 900px) {
  .map-hero-in,
  .map-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
