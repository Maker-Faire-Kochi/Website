<script setup lang="ts">
import EventsDotMap, { type MapEventInfo, type MapLayer, type MapView } from '~/modules/mwm/components/EventsDotMap.vue'
import MapSheet from '~/modules/mwm/components/map/MapSheet.vue'
import MapSearch from '~/modules/mwm/components/map/MapSearch.vue'
import MapEventDetail from '~/modules/mwm/components/map/MapEventDetail.vue'
import { districtLabel, eventDay, matchesEvent, searchOptions, type SearchOption } from '~/modules/mwm/components/map/mapData'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { eventTypeLabel, type EventMapPoint, type PublicEvent } from '~~/shared/mwm/events'
import { KERALA_DISTRICTS, type KeralaDistrict } from '~~/shared/mwm/places'

definePageMeta({ layout: 'form' })
useSiteSeo('Community map · Make with Makey',
  'Map of Make with Makey events, event requests, registered makers and published builds across Kerala, district by district, from Kasaragod to Thiruvananthapuram.')
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Events', path: '/makewithmakey/events' }, { name: 'Community map', path: '/makewithmakey/events/map' }])

interface EventsMap { points: EventMapPoint[], districts: { district: KeralaDistrict, requests: number, approved: number }[] }
interface MakersMap { districts: { district: KeralaDistrict, participants: number, entries: number }[] }

const opts = { credentials: 'omit' as const }
const eventsMap = useLazyFetch<EventsMap>('/api/mwm/events/map', opts)
const makersMap = useLazyFetch<MakersMap>('/api/mwm/map', opts)
const upcoming = useLazyFetch<{ events: PublicEvent[] }>('/api/mwm/events', { ...opts, key: 'mwm-events' })

const loading = computed(() => (!eventsMap.data.value && eventsMap.status.value !== 'error')
  || (!makersMap.data.value && makersMap.status.value !== 'error'))
const failed = computed(() => !!eventsMap.error.value || !!makersMap.error.value)
const ready = computed(() => !!eventsMap.data.value || !!makersMap.data.value)
function retry() {
  if (eventsMap.error.value) eventsMap.refresh({ dedupe: 'defer' })
  if (makersMap.error.value) makersMap.refresh({ dedupe: 'defer' })
}

// ---------- URL state: ?show= &district= &q= &event= (a filtered, searched or opened map can be shared) ----------
const LAYERS = [
  { id: 'approved', label: 'Approved events', kind: 'approved' },
  { id: 'pending', label: 'Events in review', kind: 'pending' },
  { id: 'makers', label: 'Registered makers', kind: 'maker' },
  { id: 'builds', label: 'Published builds', kind: 'build' },
] as const
type LayerId = (typeof LAYERS)[number]['id']
const ALL = LAYERS.map(layer => layer.id)

const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' })
const route = useRoute()
const router = useRouter()
const districtSet = new Set<string>(KERALA_DISTRICTS)
const shown = computed<LayerId[]>(() => {
  const raw = typeof route.query.show === 'string' ? route.query.show.split(',') : null
  return raw ? ALL.filter(id => raw.includes(id)) : [...ALL]
})
const selected = computed<KeralaDistrict | null>(() => {
  const d = route.query.district
  return typeof d === 'string' && districtSet.has(d) ? d as KeralaDistrict : null
})
const openId = computed<string | null>(() => {
  const e = route.query.event
  return typeof e === 'string' && /^[\w-]{1,64}$/.test(e) ? e : null
})
const urlQ = computed(() => typeof route.query.q === 'string' ? route.query.q.slice(0, 80) : '')

interface Patch { show?: LayerId[], district?: KeralaDistrict | null, q?: string, event?: string | null }
function setQuery(patch: Patch) {
  const show = patch.show ?? shown.value
  const district = 'district' in patch ? patch.district : selected.value
  const q = 'q' in patch ? patch.q!.trim() : urlQ.value
  const event = 'event' in patch ? patch.event : openId.value
  // A district or an opened event is a place you went (Back flies you back out); a layer switch or typing is not.
  const go = district !== selected.value || event !== openId.value ? router.push : router.replace
  return go({
    query: {
      ...(show.length === ALL.length ? {} : { show: show.join(',') }),
      ...(district ? { district } : {}),
      ...(q ? { q } : {}),
      ...(event ? { event } : {}),
      ...(import.meta.dev && route.query.dots ? { dots: route.query.dots } : {}),
    },
    hash: route.hash,
  })
}
function toggle(id: LayerId) {
  void setQuery({ show: shown.value.includes(id) ? shown.value.filter(x => x !== id) : ALL.filter(x => x === id || shown.value.includes(x)) })
}
const selectDistrict = (district: KeralaDistrict | null) => setQuery({ district, event: null })
function onSelect(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  selectDistrict(districtSet.has(value) ? value as KeralaDistrict : null)
}
const reset = () => {
  qText.value = ''
  setQuery({ show: [...ALL], district: null, q: '', event: null })
}

// ---------- data -> layers ----------
/** Makers and builds are public counts; each becomes that many anonymous dots in its district. */
function countDots(rows: MakersMap['districts'] | undefined, field: 'participants' | 'entries') {
  return (rows ?? []).flatMap(row => Array.from({ length: row[field] }, (_, i) => ({ seed: `${row.district}-${i}`, district: row.district })))
}
/**
 * The map's approved dots carry only a hash of the event id (no venue). Hashing the ids of the public,
 * upcoming events the same way lets a dot open its event's card; ended events stay plain dots.
 */
const eventBySeed = ref(new Map<string, MapEventInfo>())
async function shortHash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mwm-event-dot:' + value))
  return [...new Uint8Array(digest).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const events = computed(() => [...(upcoming.data.value?.events ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at)))
const eventById = computed(() => new Map(events.value.map(e => [e.id, e])))
watch(events, async (list) => {
  if (import.meta.server || !list.length || !globalThis.crypto?.subtle) return
  const entries = await Promise.all(list.map(async e => [await shortHash(e.id), {
    id: e.id,
    title: e.title,
    when: when.format(new Date(e.starts_at)),
    datetime: e.starts_at,
    type: eventTypeLabel(e.event_type),
    venue: e.venue_name,
    mapsLink: e.maps_link,
  }] as const))
  eventBySeed.value = new Map(entries)
}, { immediate: true })

/** Dev only: `?dots=200` adds that many synthetic maker and review dots to check smoothness. Never in a build. */
const devDots = computed(() => {
  if (!import.meta.dev) return 0
  const n = Number(route.query.dots)
  return Number.isFinite(n) ? Math.min(3000, Math.max(0, Math.floor(n))) : 0
})
const inKerala = KERALA_DISTRICTS.filter(d => d !== 'Elsewhere')
const synthetic = (n: number, tag: string) => Array.from({ length: n }, (_, i) => ({ seed: `dev-${tag}-${i}`, district: inKerala[(i * 7 + (i >> 3)) % inKerala.length]! }))

const pointsByLayer = computed<Record<LayerId, MapLayer['points']>>(() => {
  const points = eventsMap.data.value?.points ?? []
  return {
    approved: points.filter(p => p.status === 'approved').map(p => ({ ...p, event: eventBySeed.value.get(p.seed) })),
    pending: [...points.filter(p => p.status === 'pending'), ...synthetic(Math.round(devDots.value * 0.2), 'p')],
    makers: [...countDots(makersMap.data.value?.districts, 'participants'), ...synthetic(Math.round(devDots.value * 0.8), 'm')],
    builds: countDots(makersMap.data.value?.districts, 'entries'),
  }
})
const layers = computed<MapLayer[]>(() => LAYERS
  .filter(layer => shown.value.includes(layer.id))
  .map(layer => ({ ...layer, points: pointsByLayer.value[layer.id] })))
const totals = computed(() => Object.fromEntries(LAYERS.map(l => [l.id, pointsByLayer.value[l.id].length])) as Record<LayerId, number>)

const rows = computed(() => {
  const ev = new Map(eventsMap.data.value?.districts.map(r => [r.district, r]))
  const mk = new Map(makersMap.data.value?.districts.map(r => [r.district, r]))
  return KERALA_DISTRICTS
    .filter(district => !selected.value || district === selected.value)
    .map(district => ({
      district,
      approved: ev.get(district)?.approved ?? null,
      pending: ev.has(district) ? ev.get(district)!.requests - ev.get(district)!.approved : null,
      makers: mk.get(district)?.participants ?? null,
      builds: mk.get(district)?.entries ?? null,
    }))
})

// ---------- the list: what the camera shows ----------
const mapRef = ref<InstanceType<typeof EventsDotMap> | null>(null)
const sheet = ref<InstanceType<typeof MapSheet> | null>(null)
const detail = ref<InstanceType<typeof MapEventDetail> | null>(null)
const view = ref<MapView | null>(null)
const cover = ref(0)
const hot = ref<string | null>(null)
const qText = ref(urlQ.value)
watch(urlQ, (q) => {
  if (q !== qText.value.trim()) qText.value = q
})
let qTimer: ReturnType<typeof setTimeout> | undefined
watch(qText, (q) => {
  clearTimeout(qTimer)
  qTimer = setTimeout(() => q.trim() !== urlQ.value && setQuery({ q }), 400)
})

const showsEvents = computed(() => shown.value.includes('approved'))
const inView = computed(() => {
  const ids = new Set(view.value?.events ?? [])
  return events.value.filter(e => ids.has(e.id))
})
const listEvents = computed(() => inView.value.filter(e => matchesEvent(e, qText.value)))
const matchesOutside = computed(() => qText.value.trim()
  ? events.value.filter(e => matchesEvent(e, qText.value)).length - listEvents.value.length
  : 0)
const countLine = computed(() => {
  if (!ready.value || !view.value) return 'Loading the map…'
  if (!showsEvents.value) return 'Approved events are hidden'
  const n = listEvents.value.length
  return qText.value.trim() ? `${n} ${n === 1 ? 'match' : 'matches'} in view` : `${n} ${n === 1 ? 'event' : 'events'} in view`
})
const alsoLine = computed(() => {
  const c = view.value?.counts
  if (!c) return ''
  const parts: string[] = []
  if (shown.value.includes('pending') && c.pending) parts.push(`${c.pending} in review`)
  if (shown.value.includes('makers') && c.maker) parts.push(`${c.maker} ${c.maker === 1 ? 'maker' : 'makers'}`)
  if (shown.value.includes('builds') && c.build) parts.push(`${c.build} ${c.build === 1 ? 'build' : 'builds'}`)
  return parts.length ? `Also here: ${parts.join(' · ')}` : ''
})
const options = computed(() => searchOptions(events.value, qText.value))

const openEvent = computed(() => openId.value ? eventById.value.get(openId.value) ?? null : null)
function open(id: string | null, focus = true, extra: Patch = {}) {
  if (id === openId.value) return
  const ev = id ? eventById.value.get(id) : null
  void setQuery({ ...extra, event: id, ...(ev && selected.value && ev.district !== selected.value ? { district: null } : {}) })
  if (id) {
    sheet.value?.setSnap('half')
    focusDetail = focus
  }
}
// The card mounts after the route changes, so focus moves once it is there.
let focusDetail = false
watch(openEvent, (ev) => {
  if (!ev || !focusDetail) return
  focusDetail = false
  nextTick(() => detail.value?.focus())
})
function closeEvent() {
  const id = openId.value
  void setQuery({ event: null }).then(() => nextTick(() =>
    document.querySelector<HTMLElement>(`[data-list-event="${CSS.escape(id ?? '')}"]`)?.focus({ preventScroll: true })))
}
function onPick(o: SearchOption) {
  qText.value = ''
  if (o.kind === 'event') {
    open(o.id, true, { q: '', ...(showsEvents.value ? {} : { show: ALL.filter(x => x === 'approved' || shown.value.includes(x)) }) })
  }
  else {
    setQuery({ district: o.id as KeralaDistrict, event: null, q: '' })
    sheet.value?.setSnap('half')
  }
}
const showEvents = () => setQuery({ show: ALL.filter(x => x === 'approved' || shown.value.includes(x)) })

/** What the polite live region says when the district changes. */
const announcement = computed(() => {
  if (loading.value) return 'Loading the map…'
  if (!selected.value) return ''
  const row = rows.value[0]
  const name = districtLabel(selected.value)
  if (!row) return `Showing ${name}`
  return `Showing ${name}: ${row.approved ?? 0} approved events, ${row.pending ?? 0} in review, ${row.makers ?? 0} registered makers, ${row.builds ?? 0} published builds.`
})
const requestLink = computed(() => selected.value
  ? { path: '/makewithmakey/events/request', query: { district: selected.value } }
  : '/makewithmakey/events/request')
const selectedRow = computed(() => selected.value ? rows.value[0] : null)

const isTouch = ref(false)
const isMac = ref(false)
onMounted(() => {
  isTouch.value = matchMedia('(pointer: coarse)').matches
  isMac.value = /Mac/.test(navigator.platform)
})
onBeforeUnmount(() => clearTimeout(qTimer))
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Community map</h1></div>
        <p class="copy">Events, event requests, registered makers and published builds across Kerala. Each dot sits at a random spot inside its district, so no address is shown. Venues appear only for approved events.</p>
        <div class="sheet-actions">
          <NuxtLink to="/makewithmakey/events/request" class="key key-red">Request an event</NuxtLink>
          <NuxtLink to="/makewithmakey/register" class="key">Register for the sprint</NuxtLink>
          <NuxtLink to="/makewithmakey/submit" class="key">Submit a build</NuxtLink>
          <NuxtLink to="/makewithmakey#events" class="key">Upcoming events</NuxtLink>
        </div>
      </div>
    </header>

    <section class="field field-paper sheet-body" aria-label="Community map">
      <div class="wrap">
        <div class="filters">
          <fieldset class="layer-keys">
            <legend>Show on the map</legend>
            <button v-for="layer in LAYERS" :key="layer.id" type="button" class="layer-key"
              :aria-pressed="shown.includes(layer.id)" @click="toggle(layer.id)">
              <svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" class="swatch-bg" /><circle cx="6" cy="6" :r="layer.kind === 'maker' ? 2.8 : 3.4" class="dot" :class="layer.kind" /></svg>
              {{ layer.label }}
              <span class="layer-count">{{ ready ? totals[layer.id] : '…' }}</span>
            </button>
          </fieldset>
          <div class="district-filter">
            <label for="map-district">District</label>
            <select id="map-district" :value="selected ?? ''" @change="onSelect">
              <option value="">All districts</option>
              <option v-for="d in KERALA_DISTRICTS" :key="d" :value="d">{{ districtLabel(d) }}</option>
            </select>
            <button v-if="selected || shown.length !== LAYERS.length || urlQ || openId" type="button" class="key reset-key" @click="reset">Show everything</button>
          </div>
        </div>

        <p class="visually-hidden" role="status">{{ announcement }}</p>
        <div class="map-shell" :aria-busy="loading">
          <MapSheet ref="sheet" class="shell-sheet" @cover="cover = $event">
            <template #head="{ snap, setSnap }">
              <div class="list-bar">
                <p class="in-view"><strong>{{ countLine }}</strong><span v-if="alsoLine" class="also">{{ alsoLine }}</span></p>
                <div class="list-toggle" role="group" aria-label="Show the list or the map">
                  <button type="button" :aria-pressed="snap !== 'peek'" @click="setSnap('full')">List</button>
                  <button type="button" :aria-pressed="snap === 'peek'" @click="setSnap('peek')">Map</button>
                </div>
              </div>
              <MapSearch v-model="qText" :options="options" @pick="onPick" />
            </template>

            <MapEventDetail v-if="openEvent" ref="detail" :event="openEvent" @close="closeEvent" />
            <template v-else>
              <section v-if="selected" class="district-card" aria-labelledby="district-card-title">
                <h2 id="district-card-title" class="district-name" :style="{ '--chars': districtLabel(selected).length }">{{ districtLabel(selected) }}</h2>
                <p v-if="selectedRow" class="district-nums">
                  <span><strong>{{ selectedRow.approved ?? '…' }}</strong> events</span>
                  <span><strong>{{ selectedRow.pending ?? '…' }}</strong> in review</span>
                  <span><strong>{{ selectedRow.makers ?? '…' }}</strong> makers</span>
                  <span><strong>{{ selectedRow.builds ?? '…' }}</strong> builds</span>
                </p>
                <div class="district-actions">
                  <NuxtLink :to="requestLink" class="key key-red">Host an event here</NuxtLink>
                  <button type="button" class="key" @click="selectDistrict(null)">All districts</button>
                </div>
              </section>

              <h2 class="list-title">{{ qText.trim() ? 'Matching events in view' : 'Upcoming events in view' }}</h2>
              <ul v-if="!ready || !view" class="ev-list" aria-hidden="true">
                <li v-for="i in 3" :key="i" class="ev-row is-skeleton"><LoadingSkeleton :width="3" :height="2.75" /><span><LoadingSkeleton :width="12" :height="1" /><LoadingSkeleton :width="8" :height="0.85" /></span></li>
              </ul>
              <div v-else-if="!showsEvents" class="list-empty">
                <p>Approved events are switched off.</p>
                <button type="button" class="key" @click="showEvents">Show approved events</button>
              </div>
              <ul v-else-if="listEvents.length" class="ev-list" role="list">
                <li v-for="e in listEvents" :key="e.id">
                  <button type="button" class="ev-row" :class="{ 'is-hot': hot === e.id }" :data-list-event="e.id"
                    @click="open(e.id)" @pointerenter="hot = e.id" @pointerleave="hot = null" @focus="hot = e.id" @blur="hot = null">
                    <span class="ev-date" aria-hidden="true"><b>{{ eventDay(e.starts_at).split(' ')[1] }}</b>{{ eventDay(e.starts_at).split(' ')[2] }}</span>
                    <span class="ev-text">
                      <span class="ev-name">{{ e.title }}</span>
                      <span class="ev-sub">{{ eventTypeLabel(e.event_type) }} · <time :datetime="e.starts_at">{{ eventDay(e.starts_at) }}</time> · {{ e.venue_name }}, {{ districtLabel(e.district) }}</span>
                    </span>
                  </button>
                </li>
              </ul>
              <div v-else class="list-empty">
                <p v-if="qText.trim()">No events in view match “{{ qText.trim() }}”.</p>
                <p v-else>No upcoming events in this part of the map yet.</p>
                <div class="district-actions">
                  <button v-if="qText.trim()" type="button" class="key" @click="qText = ''">Clear search</button>
                  <NuxtLink :to="requestLink" class="key key-red">Host an event{{ selected && selected !== 'Elsewhere' ? ` in ${selected}` : '' }}</NuxtLink>
                </div>
              </div>
              <p v-if="matchesOutside > 0" class="outside">
                {{ matchesOutside }} more {{ matchesOutside === 1 ? 'match is' : 'matches are' }} outside the view.
                <button type="button" class="text-link" @click="selected ? selectDistrict(null) : mapRef?.resetView()">Show all of Kerala</button>
              </p>
            </template>
          </MapSheet>

          <div class="map-column">
            <EventsDotMap ref="mapRef" :layers="layers" :selected="selected" :loading="!ready"
              :active-event="openEvent ? openEvent.id : null" :hot-event="hot" :cover="cover"
              @select="selectDistrict" @open="open($event, false)" @hover="hot = $event" @view="view = $event" />
            <div v-if="failed" class="map-error">
              <p role="alert">Some map data is temporarily unavailable.</p>
              <button type="button" class="key key-red request-key" @click="retry">Retry</button>
            </div>
          </div>
        </div>
        <p class="map-help">
          <template v-if="isTouch">Pinch to zoom, then drag to move. Double-tap zooms in. Tap a numbered group to open it, or a district to fly to it.</template>
          <template v-else>Drag to move, {{ isMac ? '⌘' : 'Ctrl' }} + scroll or pinch to zoom, double-click to zoom in. Click a numbered group to open it, or a district to fly to it.</template>
        </p>

        <div class="numbers">
          <table class="district-counts" :class="{ 'is-unavailable': !loading && !ready }" :aria-hidden="!ready || undefined">
            <caption>{{ selected ? `${districtLabel(selected)} in numbers` : 'Every district in numbers' }}</caption>
            <colgroup><col class="district-col" /><col span="4" /></colgroup>
            <thead>
              <tr>
                <th scope="col">District</th>
                <th scope="col"><abbr title="Approved events">Events</abbr></th>
                <th scope="col"><abbr title="Events in review">Review</abbr></th>
                <th scope="col"><abbr title="Registered makers">Makers</abbr></th>
                <th scope="col"><abbr title="Published builds">Builds</abbr></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.district">
                <th scope="row">
                  <button type="button" class="district-link" :aria-pressed="selected === row.district"
                    @click="selectDistrict(selected === row.district ? null : row.district)">{{ districtLabel(row.district) }}</button>
                </th>
                <td><LoadingSkeleton v-if="row.approved === null && loading" :width="1.25" />{{ row.approved }}</td>
                <td><LoadingSkeleton v-if="row.pending === null && loading" :width="1.25" />{{ row.pending }}</td>
                <td><LoadingSkeleton v-if="row.makers === null && loading" :width="1.25" />{{ row.makers }}</td>
                <td><LoadingSkeleton v-if="row.builds === null && loading" :width="1.25" />{{ row.builds }}</td>
              </tr>
            </tbody>
          </table>
          <p class="note">Makers are counted only if they chose to appear in map counts. Builds are accepted entries their team agreed to publish. "Show my district" uses your location once, in this browser only: it is never stored or sent.</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.filters { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem 2rem; margin-bottom: 1.5rem; }
.layer-keys { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.layer-keys legend { width: 100%; padding: 0 0 0.5rem; font-weight: 700; }
.layer-key {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.75rem;
  padding: 0.4rem 0.8rem;
  border: 0.125rem solid var(--field-blue);
  background: var(--pn-enamel);
  color: var(--field-blue);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.layer-key[aria-pressed='true'] { background: var(--field-blue); color: var(--color-white); }
.layer-key[aria-pressed='false'] { border-style: dashed; }
.layer-key[aria-pressed='false'] .dot { opacity: 0.4; }
.layer-key svg { width: 1.125rem; height: 1.125rem; flex: none; }
.swatch-bg { fill: var(--pn-enamel); }
.layer-key:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
.layer-count { font-variant-numeric: tabular-nums; font-weight: 700; }
.dot.approved { fill: var(--field-blue); }
.dot.pending { fill: var(--pn-enamel); stroke: var(--field-blue); stroke-width: 1.2; }
.dot.maker { fill: var(--color-red-cta); }
.dot.build { fill: var(--pn-ink); }
.district-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.district-filter label { font-weight: 700; }
.district-filter select {
  min-height: 2.75rem;
  padding: 0.4rem 0.6rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  font: inherit;
  font-size: 1rem;
}
.reset-key { min-height: 2.75rem; }

/* ---------- the shell: list beside the map (wide) or a sheet over it (narrow) ---------- */
.map-shell {
  --map-h: clamp(30rem, calc(100svh - var(--sheet-bar-h, 4.5rem) - 2.5rem), 52rem);
  position: relative;
  display: grid;
  min-width: 0;
}
@media (max-width: 59.999rem) {
  /* The sheet slides inside the shell, so the shell clips it (and never widens the page). */
  .map-shell { overflow: hidden; }
}
@media (min-width: 60rem) {
  .map-shell {
    --map-h: clamp(32rem, calc(100svh - var(--sheet-bar-h, 4.5rem) - 4rem), 56rem);
    grid-template-columns: minmax(19rem, 23rem) minmax(0, 1fr);
    gap: 1.5rem;
    align-items: start;
  }
}
.map-column { display: grid; min-width: 0; align-content: start; }
.map-column > * { grid-area: 1 / 1; }
.is-unavailable { visibility: hidden; }
.map-error {
  z-index: 2;
  align-self: start;
  justify-self: center;
  margin-top: 4.5rem;
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  padding: 1rem;
  border: 0.0625rem solid var(--pn-ink);
  background: var(--pn-enamel);
}

/* ---------- list head ---------- */
.list-bar { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; min-width: 0; }
.in-view { display: grid; gap: 0.1rem; margin: 0; min-width: 0; font-variant-numeric: tabular-nums; }
.in-view strong { font-size: 1rem; }
.also { font-size: 0.8125rem; color: var(--pn-label); }
.list-toggle { display: flex; flex: none; }
.list-toggle button {
  min-width: 3.5rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  color: var(--pn-ink);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.list-toggle button + button { border-left: 0; }
.list-toggle button[aria-pressed='true'] { background: var(--pn-ink); color: var(--color-white); }
.list-toggle button:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; position: relative; }
@media (min-width: 60rem) {
  .list-toggle { display: none; }
}

/* ---------- list body ---------- */
.district-card { display: grid; gap: 0.6rem; margin-bottom: 1.25rem; padding-bottom: 1rem; border-bottom: 0.125rem solid var(--pn-ink); container-type: inline-size; }
.district-name {
  margin: 0;
  font-family: var(--font-panel);
  font-weight: 400;
  line-height: var(--lh-display);
  color: var(--field-blue);
  /* Long names (Thiruvananthapuram) shrink to fit the panel instead of breaking mid-word. */
  font-size: min(1.75rem, calc(96cqi / (var(--chars, 10) * 0.74)));
  overflow-wrap: anywhere;
}
.district-nums { display: flex; flex-wrap: wrap; gap: 0.2rem 0.9rem; margin: 0; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.district-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.list-title { margin: 0 0 0.5rem; font-family: var(--font-readout); font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--pn-label); }
.ev-list { display: grid; margin: 0; padding: 0; list-style: none; }
.ev-row {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  align-items: start;
  gap: 0.75rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.65rem 0.5rem;
  border: 0;
  border-top: 0.0625rem solid var(--color-hairline);
  background: none;
  color: var(--pn-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
li:first-child > .ev-row { border-top: 0; }
.ev-row.is-hot { background: var(--field-yellow); }
@media (hover: hover) {
  .ev-row:hover { background: var(--field-yellow); }
}
.ev-row:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: -0.1875rem; }
.ev-row.is-skeleton { cursor: default; }
.ev-row.is-skeleton > span:last-child { display: grid; gap: 0.35rem; }
.ev-date {
  display: grid;
  justify-items: center;
  padding: 0.3rem 0 0.25rem;
  border: 0.125rem solid var(--field-blue);
  background: var(--color-white);
  color: var(--field-blue);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  line-height: 1.1;
}
.ev-date b { font-family: var(--font-panel); font-weight: 400; font-size: 1.25rem; letter-spacing: 0; }
.ev-text { display: grid; gap: 0.15rem; min-width: 0; }
.ev-name { font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
.ev-sub { font-size: 0.8125rem; color: var(--pn-label); overflow-wrap: anywhere; }
.list-empty { display: grid; gap: 0.75rem; justify-items: start; }
.list-empty p { margin: 0; }
.outside { margin: 0.75rem 0 0; font-size: 0.875rem; color: var(--pn-label); }
.text-link {
  min-height: 2.75rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--field-blue);
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.15em;
  cursor: pointer;
}
.text-link:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }

.map-help { margin: 0.75rem 0 0; font-size: 0.875rem; color: var(--pn-label); }
@media (min-width: 60rem) {
  .map-help { margin-left: calc(min(23rem, max(19rem, 30%)) + 1.5rem); }
}

/* ---------- the numbers ---------- */
.numbers { display: grid; gap: 1rem; margin-top: clamp(2rem, 5vw, 3.5rem); max-width: 44rem; }
.district-counts { width: 100%; table-layout: fixed; border-collapse: collapse; overflow-wrap: anywhere; }
.district-col { width: 36%; }
.district-counts caption { text-align: left; font-weight: 700; padding-bottom: 0.5rem; }
.district-counts :is(th, td) { padding: 0.45rem 0.2rem; border-bottom: 0.0625rem solid var(--color-hairline); }
.district-counts th:first-child { text-align: left; }
.district-counts :is(th, td):not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
.district-counts abbr { text-decoration: none; }
.district-counts .loading-skeleton { margin-inline-start: auto; }
.district-link {
  min-height: 2.75rem;
  padding: 0.25rem 0;
  border: 0;
  background: none;
  color: var(--field-blue);
  font: inherit;
  font-weight: 600;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 0.15em;
  cursor: pointer;
}
.district-link[aria-pressed='true'] { color: var(--pn-ink); text-decoration-thickness: 0.15em; }
.district-link:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
.note { margin: 0; font-size: 0.875rem; color: var(--pn-label); }
</style>
