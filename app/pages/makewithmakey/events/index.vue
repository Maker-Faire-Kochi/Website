<script setup lang="ts">
import MwmEventCard from '~/modules/mwm/components/MwmEventCard.vue'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { EVENT_TYPES, type EventType, type PublicEvent } from '~~/shared/mwm/events'
import { communityEventList } from '~~/shared/seo/jsonld'
import { KERALA_DISTRICTS, type KeralaDistrict } from '~~/shared/mwm/places'

definePageMeta({ layout: 'form' })
useSiteSeo('Maker Events in Kerala · Make with Makey',
  'Upcoming Make with Makey build days, workshops, meetups and talks run by makers across Kerala, with dates, venues and Google Maps links for each one.')
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Events', path: '/makewithmakey/events' }])

const { data, error, status, refresh } = useLazyFetch<{ events: PublicEvent[] }>('/api/mwm/events', {
  key: 'mwm-events',
  credentials: 'omit',
})
const loading = computed(() => !data.value && !error.value)
const all = computed(() => data.value?.events ?? [])
// Every listed event as schema.org Event, from the public fields only (`toPublicEvent`).
useJsonLd('events-schema', () => [communityEventList(all.value)])

// Filters live in the URL so a filtered list can be shared.
const route = useRoute()
const router = useRouter()
const typeSet = new Set<string>(EVENT_TYPES.map(t => t.value))
const districtSet = new Set<string>(KERALA_DISTRICTS)
const type = computed<EventType | null>(() => typeof route.query.type === 'string' && typeSet.has(route.query.type) ? route.query.type as EventType : null)
const district = computed<KeralaDistrict | null>(() => typeof route.query.district === 'string' && districtSet.has(route.query.district) ? route.query.district as KeralaDistrict : null)
function setFilter(patch: { type?: EventType | null, district?: KeralaDistrict | null }) {
  const next = { type: 'type' in patch ? patch.type : type.value, district: 'district' in patch ? patch.district : district.value }
  void router.replace({ query: { ...(next.type ? { type: next.type } : {}), ...(next.district ? { district: next.district } : {}) } })
}
function onDistrict(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  setFilter({ district: districtSet.has(value) ? value as KeralaDistrict : null })
}

const typeCounts = computed(() => {
  const counts = new Map<EventType, number>()
  for (const e of all.value) if (!district.value || e.district === district.value) counts.set(e.event_type, (counts.get(e.event_type) ?? 0) + 1)
  return counts
})
const shown = computed(() => all.value.filter(e => (!type.value || e.event_type === type.value) && (!district.value || e.district === district.value)))
const filtered = computed(() => !!type.value || !!district.value)
const resultRest = computed(() => {
  const n = shown.value.length
  return `${n === 1 ? 'event' : 'events'}${district.value ? ` in ${district.value === 'Elsewhere' ? 'outside Kerala' : district.value}` : ''}`
})

// Filtering moves the cards that stay (FLIP), so a change reads as the same board re-sorted.
// Only when motion runs: with no CSS motion, a set duration would keep leaving cards on screen.
const { state: motion } = useMotion()
const listMotion = computed(() => motion.value === 'running' ? { enter: 950, leave: 200 } : undefined)
// Cards already in the server HTML are not re-entered on hydration; later ones (after the
// skeleton, after a filter) are.
const appear = ref(false)
onMounted(() => { appear.value = true })
/** A leaving card keeps its cell while it fades, so the others can glide into the gap at once. */
function holdLeaving(el: Element) {
  if (motion.value !== 'running') return
  const card = el as HTMLElement
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = card
  Object.assign(card.style, {
    position: 'absolute', left: `${offsetLeft}px`, top: `${offsetTop}px`,
    width: `${offsetWidth}px`, height: `${offsetHeight}px`, margin: '0',
  })
}
const requestLink = computed(() => district.value
  ? { path: '/makewithmakey/events/request', query: { district: district.value } }
  : '/makewithmakey/events/request')
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Events</h1></div>
        <p class="copy">Build days, workshops, meetups and talks run by makers across Kerala. Every listing is reviewed by the Maker Faire Kochi organizers.</p>
        <div class="sheet-actions">
          <NuxtLink to="/makewithmakey/events/request" class="key key-red">Request an event</NuxtLink>
          <NuxtLink to="/makewithmakey/events/map" class="key">Community map</NuxtLink>
          <NuxtLink to="/makewithmakey/register" class="key">Register for the sprint</NuxtLink>
        </div>
      </div>
    </header>

    <section class="field field-paper sheet-body" aria-labelledby="events-results">
      <div class="wrap events-wrap">
        <div class="filters">
          <fieldset class="type-keys">
            <legend>Type</legend>
            <button type="button" class="type-key" :aria-pressed="!type" @click="setFilter({ type: null })">All</button>
            <button v-for="t in EVENT_TYPES" :key="t.value" type="button" class="type-key"
              :aria-pressed="type === t.value" @click="setFilter({ type: type === t.value ? null : t.value })">
              {{ t.label }} <Transition name="ev-tick" mode="out-in"><span v-if="data" :key="typeCounts.get(t.value) ?? 0" class="type-count">{{ typeCounts.get(t.value) ?? 0 }}</span></Transition>
            </button>
          </fieldset>
          <div class="district-filter">
            <label for="events-district">District</label>
            <select id="events-district" :value="district ?? ''" @change="onDistrict">
              <option value="">All districts</option>
              <option v-for="d in KERALA_DISTRICTS" :key="d" :value="d">{{ d === 'Elsewhere' ? 'Outside Kerala' : d }}</option>
            </select>
          </div>
        </div>

        <div class="results-head">
          <h2 id="events-results" class="results-line" aria-live="polite">
            <template v-if="loading">Loading events…</template>
            <template v-else><Transition name="ev-tick" mode="out-in"><span :key="shown.length" class="results-count">{{ shown.length }}</span></Transition> {{ resultRest }}</template>
          </h2>
          <button v-if="filtered" type="button" class="key clear-key" @click="setFilter({ type: null, district: null })">Clear filters</button>
        </div>

        <div :aria-busy="loading">
          <ul v-if="loading" class="ev-list" aria-hidden="true">
            <MwmEventCard v-for="n in 3" :key="n" skeleton />
          </ul>
          <div v-else-if="error && !data" class="ev-state">
            <p role="alert">Events are temporarily unavailable.</p>
            <button type="button" class="key key-red request-key" :disabled="status === 'pending'"
              :aria-busy="status === 'pending'" @click="refresh({ dedupe: 'defer' })">Retry</button>
          </div>
          <div v-else-if="!shown.length" class="ev-state">
            <p v-if="filtered">No upcoming events match these filters.</p>
            <p v-else>No events listed yet. Be the first to host one.</p>
            <div class="state-actions">
              <NuxtLink :to="requestLink" class="key key-red">{{ district ? `Host an event in ${district === 'Elsewhere' ? 'your area' : district}` : 'Request an event' }}</NuxtLink>
              <button v-if="filtered" type="button" class="key" @click="setFilter({ type: null, district: null })">Show all events</button>
            </div>
          </div>
          <TransitionGroup v-else tag="ul" name="ev" class="ev-list" :appear="appear" :duration="listMotion"
            @before-leave="holdLeaving">
            <MwmEventCard v-for="(e, i) in shown" :key="e.id" :event="e" :style="{ '--ev-i': i }" />
          </TransitionGroup>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.events-wrap { display: grid; gap: 1.25rem; }
.filters { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem 2rem; }
.type-keys { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.type-keys legend { width: 100%; padding: 0 0 0.5rem; font-weight: 700; }
.type-key {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0.4rem 0.9rem;
  border: 0.125rem solid var(--field-blue);
  background: var(--pn-enamel);
  color: var(--field-blue);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.type-key[aria-pressed='true'] { background: var(--field-blue); color: var(--color-white); }
.type-key:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
@media (hover: hover) {
  .type-key:hover { box-shadow: inset 0 -0.25rem 0 currentColor; }
  .type-key[aria-pressed='true']:hover { box-shadow: inset 0 -0.25rem 0 var(--field-yellow); }
}
.type-count { display: inline-block; font-variant-numeric: tabular-nums; font-weight: 700; opacity: 0.8; }
.results-count { display: inline-block; font-variant-numeric: tabular-nums; }
.district-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.district-filter label { font-weight: 700; }
.district-filter select {
  min-height: 2.75rem;
  padding: 0.4rem 0.6rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  font: inherit;
  font-size: 1rem;
  cursor: pointer;
}
.district-filter select:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
@media (hover: hover) {
  .district-filter select:hover { box-shadow: inset 0 -0.25rem 0 var(--pn-ink); }
}
.results-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; padding-top: 1rem; border-top: 0.125rem solid var(--pn-ink); }
.results-line { margin: 0; font-size: 1.125rem; font-weight: 700; }
.clear-key { min-height: 2.75rem; }
.ev-list {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ev-state {
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  max-width: 44rem;
  padding: 1rem 1.25rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
}
.ev-state p { margin: 0; }
.state-actions { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; }
</style>

<style>
/*
 * Filter keys press in like a physical key, and the counts tick over like an odometer when they
 * change (a keyed <Transition>, so nothing replays on hydration). The card motion itself lives in MwmEventCard.vue.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .events-wrap .type-key {
    transition: transform 80ms var(--ease-out), box-shadow 120ms var(--ease-out), background-color 120ms linear, color 120ms linear;
  }
  html[data-motion='running'] .events-wrap .type-key:active { transform: translateY(0.125rem); }
  html[data-motion='running'] .events-wrap .ev-tick-enter-active { animation: ev-tick 300ms var(--ease-out); }
  html[data-motion='running'] .events-wrap .district-filter select { transition: box-shadow 120ms var(--ease-out); }
}

@keyframes ev-tick {
  from { opacity: 0; transform: translateY(55%); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
