<script setup lang="ts">
/**
 * The maker passport as a booklet: identity page, visa stamps, endorsements (swag) and
 * observations, each a real passport-proportioned page (88 x 125). Wide: two pages side by side as
 * an open spread, turned with the page keys. Narrow: the pages one under another.
 *
 * Motion (only under prefers-reduced-motion: no-preference AND the site's motion = running):
 *   - opening, once per handle per visit: the closed cover swings open on the spine (PassportLeaf)
 *   - turning: the right page bends over onto the left (PassportLeaf)
 *   - stamping: new stamps are pressed one by one, seen from above (StampMark)
 * Server render and reduced motion show the finished, open book.
 */
import { type WeekId } from '~~/shared/mwm/schedule'
import type { EntryStatus, PassportStamp } from '~~/shared/mwm/types'
import PassportPage from './passport/PassportPage.vue'
import PassportLeaf from './passport/PassportLeaf.vue'
import { thunkAt } from './passport/punch'
import { PASSPORT, SPREADS, type PageName } from './passport/context'

const props = withDefaults(defineProps<{
  loading?: boolean
  name?: string
  handle?: string
  passportNumber?: string
  stamps?: PassportStamp[]
  stickerWeeks?: WeekId[]
  milestone?: number
  finisher?: boolean
  helloMaker?: boolean
  /** Home district, or "City · District" on a public passport. */
  location?: string
  /** Owner's view only: maker type, place of issue (build-day city) and the registration date. */
  designation?: string | null
  place?: string | null
  issued?: string | null
  states?: { week: WeekId, status: EntryStatus }[]
  disqualified?: boolean
  published?: boolean
  /** The maker's photo for the identity page. None: Makey's silhouette. */
  photoUrl?: string | null
  /** The photo slot becomes a button that emits `add-photo` (owner's view only). */
  photoEditable?: boolean
  /** Remember the stamps shown (localStorage, per handle) and press in only the unseen ones, marked NEW. */
  trackNew?: boolean
}>(), {
  name: '', handle: '', passportNumber: '', stamps: () => [], stickerWeeks: () => [], milestone: 0,
  photoUrl: null, photoEditable: false, trackNew: false,
})
const emit = defineEmits<{ 'add-photo': [] }>()

// ── Timing (ms). Press: StampMark; leaf: PassportLeaf. ──────────────────────
const OPEN_MS = 1150
const TURN_MS = 780
const PRESS_MS = 720
const IMPACT_MS = 288
/** The next stamp comes down as the last one lifts clear: one hand, never two stamps in the air. */
const PRESS_GAP = 560

// ── What the pages read ─────────────────────────────────────────────────────
const pressing = ref(new Set<string>())
const pressDelay = ref(new Map<string, string>())
const newIds = ref(new Set<string>())
const visasEl = ref<HTMLElement | null>(null)
const book = computed(() => ({
  name: props.name, handle: props.handle, passportNumber: props.passportNumber,
  location: props.location, designation: props.designation, place: props.place, issued: props.issued,
  published: !!props.published, disqualified: !!props.disqualified, finisher: !!props.finisher,
  milestone: props.milestone, photoUrl: props.photoUrl, photoEditable: props.photoEditable,
}))
const schedule = useMwmWeeks()
const weeks = computed(() => schedule.value.map(week => ({
  ...week,
  stamp: props.stamps.find(s => s.week === week.id),
  state: props.states?.find(s => s.week === week.id)?.status,
})))
provide(PASSPORT, {
  book, weeks, pressing, pressDelay, newIds, visasEl,
  addPhoto: () => emit('add-photo'),
  pressed: id => pressing.value.delete(id),
})

// ── Spreads and the turning leaf ────────────────────────────────────────────
const root = ref<HTMLElement | null>(null)
const spread = ref(0)
interface Anim { kind: 'open' | 'turn', front: PageName | 'cover', back: PageName | 'board', reverse: boolean, under?: [PageName, PageName], style: Record<string, string> }
const anim = ref<Anim | null>(null)
let animDone: (() => void) | null = null
const { state: motion, view, mounted } = useMotion()
const canAnimate = () => motion.value === 'running'

/** Same breakpoint as the CSS container query: two pages side by side from 44rem. */
function isSpread() {
  const el = root.value
  if (!el) return false
  return el.clientWidth >= 44 * parseFloat(getComputedStyle(document.documentElement).fontSize)
}
/** Where the leaf goes: over `page` (its box, relative to the book). */
function leafBox(page: Element | null | undefined): Record<string, string> {
  if (!(page instanceof HTMLElement)) return {}
  return { '--pw': `${page.offsetWidth}px`, '--ph': `${page.offsetHeight}px`, left: `${page.offsetLeft}px`, top: `${page.offsetTop}px` }
}
const currentPages = () => root.value?.querySelectorAll<HTMLElement>('.ppb-spread.is-current > .ppp')
function play(next: Anim, done?: () => void) {
  anim.value = next
  animDone = done ?? null
}
function onLeafDone() {
  const done = animDone
  anim.value = null
  animDone = null
  done?.()
}

function open() {
  if (!canAnimate()) return false
  const pages = currentPages()
  if (!pages?.length) return false
  const wide = isSpread()
  // Wide: the cover lies on the right page and opens onto the left. Narrow: it lies on the first page.
  const target = wide ? pages[1] : pages[0]
  play({ kind: 'open', front: 'cover', back: wide ? 'data' : 'board', reverse: false, style: leafBox(target) })
  return true
}
function turn(to: number) {
  if (to === spread.value || to < 0 || to >= SPREADS.length) return
  const pages = currentPages()
  if (!canAnimate() || anim.value || !isSpread() || !pages?.length) {
    spread.value = to
    return
  }
  const right = pages[1]!
  const forward = to > spread.value
  // Under the leaf: the first spread's left page and the last spread's right page; the leaf itself
  // carries the visa page on its front and the endorsements on its back, in either direction.
  const box = leafBox(right)
  play({
    kind: 'turn', front: SPREADS[0]![1], back: SPREADS[1]![0], reverse: !forward,
    under: [SPREADS[0]![0], SPREADS[1]![1]], style: box,
  }, () => { spread.value = to })
  if (!forward) spread.value = to // the leaf starts on the left, over the page being turned back
}

// ── Stamps ──────────────────────────────────────────────────────────────────
const seen = useState('mwm-stamps-pressed', () => new Set<string>())
const opened = useState('mwm-passport-books-opened', () => new Set<string>())
const SEVEN_DAYS = 7 * 86_400_000
let openedAt = 0
/** What the last sequence pressed, for Replay. */
let sequence: string[] = []
const byWeek = (ids: Iterable<string>) => props.stamps.filter(s => [...ids].includes(s.entry_id)).sort((a, b) => a.week - b.week).map(s => s.entry_id)
/** How long until an opening cover has landed. */
const coverWait = () => anim.value?.kind === 'open' ? Math.max(0, Math.round(openedAt + OPEN_MS - performance.now())) : 0

function press(ids: string[], start: number) {
  if (!canAnimate() || !ids.length) return
  // Stamps live on the first spread's right page: turn back to it first.
  if (spread.value !== 0) {
    turn(0)
    start += TURN_MS
  }
  ids.forEach((id, k) => {
    pressDelay.value.set(id, `${start + k * PRESS_GAP}ms`)
    pressing.value.add(id)
  })
  thunkAt(ids.map((_, k) => start + k * PRESS_GAP + IMPACT_MS))
}

function queueRecent() {
  const now = Date.now()
  const ids: string[] = []
  for (const { entry_id, stamped_at } of [...props.stamps].sort((a, b) => a.week - b.week)) {
    const age = now - Date.parse(stamped_at ?? '')
    if (age >= 0 && age <= SEVEN_DAYS && !seen.value.has(entry_id)) {
      seen.value.add(entry_id)
      ids.push(entry_id)
    }
  }
  if (!ids.length) return
  sequence = ids
  press(ids, coverWait() + 150)
}

// trackNew: the stamps this browser has not shown for this passport yet.
const storeKey = () => `mwm-seen-stamps:${props.handle}`
function readSeen(): Set<string> | null {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(storeKey()) ?? '[]')
    return new Set(Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [])
  }
  catch { return null }
}
let observer: IntersectionObserver | null = null
let waiting: string[] = []
function playNew() {
  observer?.disconnect()
  observer = null
  const ids = byWeek(waiting)
  waiting = []
  if (!ids.length) return
  // Seen once the stamp page is on screen, whether or not it animates.
  const stored = readSeen()
  if (stored) {
    try { localStorage.setItem(storeKey(), JSON.stringify([...new Set([...stored, ...ids])])) }
    catch {}
  }
  sequence = ids
  press(ids, coverWait() + 150)
}
async function trackNewStamps() {
  if (!props.trackNew || props.loading || !props.handle) return
  const stored = readSeen()
  if (!stored) return
  const fresh = props.stamps.filter(s => !stored.has(s.entry_id) && !newIds.value.has(s.entry_id)).map(s => s.entry_id)
  if (!fresh.length) return
  for (const id of fresh) newIds.value.add(id)
  waiting.push(...fresh)
  await nextTick()
  // Wait for the stamp page to be on screen, so the press is not over before anyone sees it.
  if (!visasEl.value || typeof IntersectionObserver === 'undefined') return playNew()
  observer?.disconnect()
  observer = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && playNew(), { threshold: 0.15 })
  observer.observe(visasEl.value)
}
function start() {
  if (props.loading) return
  if (props.trackNew) trackNewStamps()
  else queueRecent()
}

function openOnce() {
  if (opened.value.has(props.handle)) return
  opened.value.add(props.handle)
  if (open()) openedAt = performance.now()
}

const canReplay = computed(() => mounted.value && view.value === 'running')
async function replay() {
  pressing.value.clear()
  pressDelay.value.clear()
  anim.value = null
  spread.value = 0
  await nextTick()
  // Two frames, so the browser drops the old animations before they restart.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  if (!canAnimate()) return
  if (open()) openedAt = performance.now()
  press(sequence.length ? sequence : byWeek(props.stamps.map(s => s.entry_id)), coverWait() + 150)
}

onMounted(async () => {
  if (props.loading) return
  await nextTick()
  openOnce()
  start()
})
watch(() => [props.loading, props.stamps], async () => {
  if (props.loading || !import.meta.client) return
  // A book that arrives after its skeleton opens too, once per handle.
  await nextTick()
  openOnce()
  start()
})
watch(motion, value => {
  if (value === 'running') return
  anim.value = null
  pressing.value.clear()
})
onBeforeUnmount(() => observer?.disconnect())

const spreadLabel = (i: number) => SPREADS[i]!.map(p => ({ data: 2, visas: 3, endorse: 4, notes: 5 })[p]).join('–')
</script>

<template>
  <div ref="root" class="ppb-root">
    <p class="visually-hidden" role="status">{{ loading ? 'Loading maker passport…' : '' }}</p>
    <div class="ppb-frame" :aria-busy="loading">
      <Transition name="ppb-load">
        <div v-if="loading" key="loading" class="ppb-book" aria-hidden="true">
          <div class="ppb-spread is-current">
            <div class="ppp ppb-skel">
              <LoadingSkeleton :width="10" :height="0.75" />
              <div class="ppb-skel-id">
                <LoadingSkeleton shape="block" class="ppb-skel-photo" />
                <LoadingSkeleton :lines="4" />
              </div>
            </div>
            <div class="ppp ppb-skel"><LoadingSkeleton :width="8" :height="1" /><LoadingSkeleton shape="block" class="ppb-skel-field" /></div>
          </div>
        </div>
        <article v-else key="book" class="ppb-book" :class="{ 'is-opening': anim?.kind === 'open', 'is-turning': anim?.kind === 'turn' }"
          aria-label="Maker passport">
          <div v-for="(pair, i) in SPREADS" :key="i" class="ppb-spread" :class="{ 'is-current': i === spread }">
            <PassportPage v-for="page in pair" :key="page" :page="page" />
          </div>

          <!-- While a leaf moves: the pages under it, its shadow, and the leaf. -->
          <div v-if="anim" class="ppb-anim" aria-hidden="true">
            <template v-if="anim.under">
              <div class="ppb-under"><PassportPage v-for="page in anim.under" :key="page" :page="page" clone /></div>
            </template>
            <span class="ppb-cast" :class="`is-${anim.kind}`" :style="anim.style" />
            <PassportLeaf :kind="anim.kind" :front="anim.front" :back="anim.back" :reverse="anim.reverse" :style="anim.style" @done="onLeafDone" />
          </div>
        </article>
      </Transition>
    </div>

    <div v-if="!loading" class="ppb-keys">
      <div class="ppb-turns">
        <button type="button" class="ppb-key" :disabled="spread === 0" @click="turn(spread - 1)">
          <span aria-hidden="true">‹</span> Previous page
        </button>
        <span class="ppb-pageno" aria-live="polite">Pages {{ spreadLabel(spread) }}</span>
        <button type="button" class="ppb-key" :disabled="spread === SPREADS.length - 1" @click="turn(spread + 1)">
          Next page <span aria-hidden="true">›</span>
        </button>
      </div>
      <button v-if="canReplay" type="button" class="ppb-key ppb-replay" @click="replay">Replay</button>
    </div>
  </div>
</template>

<style>
/* Unscoped: the leaf and page clones live under it, and motion is gated on html[data-motion]. */
.ppb-root {
  container: ppb / inline-size;
  /* A turning cover may swing a little past the book; never the page. */
  overflow-x: clip;
}
.ppb-frame { position: relative; }
.ppb-book { position: relative; }

/* Narrow: every page, one under another, like pages laid out on a desk. */
.ppb-spread { display: grid; gap: 0.875rem; }
.ppb-spread + .ppb-spread { margin-block-start: 0.875rem; }
.ppb-book .ppp {
  border-radius: 0.1875rem;
  box-shadow: 0 0.0625rem 0.125rem rgb(31 32 51 / 0.18), 0 0.5rem 1.25rem -0.75rem rgb(31 32 51 / 0.35);
}

/* Wide: one open spread at a time on its blue cover boards. */
@container ppb (min-width: 44rem) {
  .ppb-book {
    padding: 0.375rem;
    border-radius: 0.375rem;
    background: linear-gradient(to right, #1E1297, #2414C2 48%, #170C80 50%, #2414C2 52%, #1E1297);
    box-shadow: 0 0.125rem 0.25rem rgb(20 12 90 / 0.25), 0 1.75rem 2.75rem -1.5rem rgb(20 12 90 / 0.55);
  }
  /* Not positioned: page offsets (where a leaf goes) are measured against the book. */
  .ppb-spread { grid-template-columns: 1fr 1fr; gap: 0; }
  .ppb-spread:not(.is-current) { display: none; }
  .ppb-spread + .ppb-spread { margin: 0; }
  /* Both pages of a spread are one height: the taller page's (stretch beats each page's own aspect-ratio).
     justify-self too: a grid item with an aspect-ratio otherwise takes its width from that height. */
  .ppb-book .ppp { border-radius: 0; box-shadow: none; align-self: stretch; justify-self: stretch; }
  /* The gutter: both pages curve down into the spine. */
  .ppb-spread > .ppp:first-child { border-radius: 0.1875rem 0 0 0.1875rem; box-shadow: inset -1.75rem 0 1.5rem -1.5rem rgb(31 32 51 / 0.22), -0.1875rem 0 0 #E9E4D6, -0.3125rem 0 0 #D8D2C2; }
  .ppb-spread > .ppp:last-child { border-radius: 0 0.1875rem 0.1875rem 0; box-shadow: inset 1.75rem 0 1.5rem -1.5rem rgb(31 32 51 / 0.22), 0.1875rem 0 0 #E9E4D6, 0.3125rem 0 0 #D8D2C2; }
}

/* ── The moving parts ── */
.ppb-anim { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.ppb-under { position: absolute; inset: 0.375rem; display: grid; grid-template-columns: 1fr 1fr; }
.ppb-under > .ppp { aspect-ratio: auto; }
.ppb-cast {
  position: absolute;
  z-index: 4;
  inline-size: var(--pw);
  block-size: var(--ph);
  background: linear-gradient(to right, rgb(16 12 40 / 0.42), rgb(16 12 40 / 0.12) 55%, transparent 90%);
  opacity: 0;
  pointer-events: none;
}
/* Opening, wide: the left board and page are not there until the cover lands on them. */
.ppb-book.is-opening .ppb-spread.is-current > .ppp:first-child { visibility: hidden; }
@container ppb (min-width: 44rem) {
  .ppb-book.is-opening { background: transparent; box-shadow: none; }
  .ppb-book.is-opening::before {
    position: absolute;
    inset: 0 0 0 50%;
    border-radius: 0 0.375rem 0.375rem 0;
    background: #1E1297;
    box-shadow: 0 1.75rem 2.75rem -1.5rem rgb(20 12 90 / 0.55);
    content: '';
  }
  .ppb-book.is-opening .ppb-spread { z-index: 1; }
}
@container ppb (max-width: 43.99rem) {
  .ppb-book.is-opening .ppb-spread.is-current > .ppp:first-child { visibility: visible; }
}

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .ppb-root .ppb-load-leave-active { position: absolute; inset: 0; transition: opacity 200ms ease-out; }
  html[data-motion='running'] .ppb-root .ppb-load-enter-active { transition: opacity 200ms ease-out; }
  html[data-motion='running'] .ppb-root :is(.ppb-load-enter-from, .ppb-load-leave-to) { opacity: 0; }

  /* Wide: the closed book sits where the right page will be, and the spread centres as it opens. */
  html[data-motion='running'] .ppb-book.is-opening { animation: ppb-centre 1150ms cubic-bezier(0.45, 0, 0.3, 1) both; }
  html[data-motion='running'] .ppb-cast.is-open { animation: ppb-cast 1150ms linear both; }
  html[data-motion='running'] .ppb-cast.is-turn { animation: ppb-cast 780ms linear both; }
}
html:not([data-motion='running']) .ppb-root .ppb-load-leave-active { display: none; }
@container ppb (max-width: 43.99rem) {
  html[data-motion='running'] .ppb-book.is-opening { animation: none; }
}
@keyframes ppb-centre {
  0%, 15% { transform: translateX(-25%); }
  100% { transform: translateX(0); }
}
/* The leaf's shadow on the page under it: strongest while it is low and close, gone when upright. */
@keyframes ppb-cast {
  0% { opacity: 0; }
  14% { opacity: 1; }
  45% { opacity: 0; }
  100% { opacity: 0; }
}

/* ── Keys under the book ── */
.ppb-keys {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  margin-block-start: 0.75rem;
}
.ppb-turns { display: none; align-items: center; gap: 0.25rem 0.75rem; }
@container ppb (min-width: 44rem) { .ppb-turns { display: flex; } }
.ppb-key {
  min-block-size: max(44px, 2.75rem);
  padding: 0 0.5rem;
  border: 0;
  background: none;
  color: var(--field-blue);
  font: 700 0.8125rem / 1 var(--font-readout);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}
.ppb-key:disabled { color: var(--pn-label); opacity: 0.55; cursor: default; }
.ppb-key:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
@media (hover: hover) { .ppb-key:not(:disabled):hover { text-decoration: underline; text-underline-offset: 0.2em; } }
.ppb-pageno { color: var(--pn-label); font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.ppb-replay { margin-inline-start: auto; text-decoration: underline; text-underline-offset: 0.2em; }

/* ── Loading ── */
.ppb-skel { display: grid; align-content: start; gap: 1rem; }
.ppb-skel-id { display: grid; grid-template-columns: 34% 1fr; gap: 1rem; }
.ppb-skel-photo { aspect-ratio: 35 / 45; block-size: auto; inline-size: 100%; }
.ppb-skel-field { block-size: 60%; inline-size: 100%; }
@container ppb (max-width: 43.99rem) { .ppb-skel + .ppb-skel { display: none; } }
</style>
