<script setup lang="ts">
import { stampDate } from '~~/shared/mwm/stampDate'
import { REWARDS, TOP_PRIZE, WEEKS, type WeekId } from '~~/shared/mwm/schedule'
import type { EntryStatus, PassportStamp } from '~~/shared/mwm/types'
import PassportCover from './passport/PassportCover.vue'
import StampTool from './passport/StampTool.vue'
import InkPad from './passport/InkPad.vue'
import { IMPACT_MS, PUNCH_GAP, PUNCH_MS, aimAtPad, stampVars, thunkAt } from './passport/punch'
import './passport-stamp.css'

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
  location?: string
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

const statuses: Record<EntryStatus, string> = {
  pending_review: 'Pending review', requires_action: 'Requires action', rejected: 'Rejected', accepted: 'Accepted',
}
const weeks = computed(() => WEEKS.map(week => ({
  ...week, stamp: props.stamps.find(stamp => stamp.week === week.id),
  state: props.states?.find(state => state.week === week.id)?.status,
})))
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
// Each week's stamp has its own shape and ink, like a page of real visa stamps;
// its angle and uneven ink are seeded from the stamp itself (stampVars).
const STAMP_LOOK = [
  { shape: 'rect', ink: 'blue', rot: '-7deg', specks: [['-4.6em', '-2em', '0.3em'], ['4.6em', '1.6em', '0.2em']] },
  { shape: 'circle', ink: 'red', rot: '10deg', specks: [['-4.6em', '1.4em', '0.26em'], ['4.2em', '-3.2em', '0.18em']] },
  { shape: 'oval', ink: 'red', rot: '-4deg', specks: [['5.8em', '-1.2em', '0.28em'], ['-5.6em', '2.2em', '0.18em']] },
  { shape: 'rect', ink: 'blue', rot: '5deg', specks: [['4.8em', '-2.2em', '0.26em'], ['-4.4em', '2em', '0.18em']] },
  { shape: 'circle', ink: 'blue', rot: '-12deg', specks: [['4.6em', '2em', '0.28em'], ['-4.2em', '-3em', '0.18em']] },
] as const
const short = (id: WeekId) => WEEKS.find(week => week.id === id)?.short ?? ''
const stampLine = (stamp: PassportStamp) => stamp.stamped_at ? stampDate(new Date(stamp.stamped_at)) : 'Stamped'
// Machine-readable zone, as on a real identity page (decorative).
const mrz = computed(() => {
  const clean = (text: string) => text.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '')
  return [
    `P<MWM<<${clean(props.name)}`.padEnd(44, '<').slice(0, 44),
    `${clean(props.passportNumber).replaceAll('<', '')}<${clean(props.handle)}`.padEnd(44, '<').slice(0, 44),
  ]
})

// ── Motion ────────────────────────────────────────────────────────────────
// Server and first client render show the finished book. Everything below
// runs after mount, and only while motion is 'running' (not Pause/reduced).
const seen = useState('mwm-stamps-pressed', () => new Set<string>())
const opened = useState('mwm-passport-books-opened', () => new Set<string>())
const opening = ref(false)
const turning = ref(false)
const leafDelay = ref('0ms')
const pressing = ref(new Set<string>())
/** Stamps this visitor had not seen before this view (trackNew): they carry a NEW tab. */
const newIds = ref(new Set<string>())
const stampsEl = ref<HTMLElement | null>(null)
const { state: motion, view, mounted } = useMotion()
const SEVEN_DAYS = 7 * 86_400_000
// The cover lifts at 150ms and lands at 1150ms. A leaf turn to the stamp page
// takes 700ms; the first punch starts 550ms into it. Punches: punch.ts.
const COVER_LANDS = 1150
const PRESS_START = 350
const LEAF_LEAD = 550
const PAD_LEAD = 200
const padRef = ref<{ $el: Element } | null>(null)
const padStyle = ref<Record<string, string>>({})
// Fixed when a stamp is queued, so a finished press never shifts the others mid-animation.
const pressDelay = ref(new Map<string, string>())
let openedAt = 0
/** What the last sequence pressed, for Replay. */
let sequence: string[] = []

const byWeek = (ids: Iterable<string>) => props.stamps.filter(s => [...ids].includes(s.entry_id)).sort((a, b) => a.week - b.week).map(s => s.entry_id)

function press(ids: string[], start: number, withLeaf: boolean) {
  if (motion.value !== 'running' || !ids.length) return
  if (withLeaf) {
    leafDelay.value = `${start}ms`
    turning.value = true
    start += LEAF_LEAD
  }
  ids.forEach((id, k) => {
    pressDelay.value.set(id, `${start + k * PUNCH_GAP}ms`)
    pressing.value.add(id)
  })
  const from = Math.max(0, start - PAD_LEAD)
  padStyle.value = { '--pp-pad-from': `${from}ms`, '--pp-pad-dur': `${start + (ids.length - 1) * PUNCH_GAP + PUNCH_MS - from}ms` }
  thunkAt(ids.map((_, k) => start + k * PUNCH_GAP + IMPACT_MS))
  // Once the pad and tools are in the page, point each tool at its colour on the pad.
  nextTick(() => aimAtPad(padRef.value?.$el ?? null, props.stamps
    .filter(s => ids.includes(s.entry_id))
    .flatMap(s => {
      const origin = stampsEl.value?.querySelector<HTMLElement>(`[data-entry='${CSS.escape(s.entry_id)}'] .stamp-space`)
      return origin ? [{ origin, ink: STAMP_LOOK[s.week].ink }] : []
    })))
}

/** How long until the opening cover has landed (0 when the book is not opening). */
const coverWait = () => opening.value ? Math.max(0, Math.round(openedAt + COVER_LANDS - performance.now())) : 0

// Default: stamps from the past seven days press once per page load.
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
  press(ids, opening.value ? COVER_LANDS + 100 : PRESS_START, false)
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
  press(ids, coverWait() + 100, true)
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
  if (!stampsEl.value || typeof IntersectionObserver === 'undefined') return playNew()
  observer?.disconnect()
  observer = new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && playNew(), { threshold: 0.15 })
  observer.observe(stampsEl.value)
}

function start() {
  if (props.loading) return
  if (props.trackNew) trackNewStamps()
  else queueRecent()
}

const canReplay = computed(() => mounted.value && view.value === 'running')
async function replay() {
  opening.value = false
  turning.value = false
  pressing.value.clear()
  pressDelay.value.clear()
  await nextTick()
  // Two frames, so the browser drops the old animations before they restart.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  if (motion.value !== 'running') return
  opening.value = true
  openedAt = performance.now()
  const ids = sequence.length ? sequence : byWeek(props.stamps.map(s => s.entry_id))
  press(ids, COVER_LANDS + 100, true)
}

onMounted(() => {
  if (props.loading) return
  opening.value = !opened.value.has(props.handle) && motion.value === 'running'
  if (opening.value) openedAt = performance.now()
  opened.value.add(props.handle)
  start()
})
watch(() => [props.loading, props.stamps], () => {
  if (props.loading || !import.meta.client) return
  // A book that arrives after its skeleton opens too, once per handle.
  if (!opened.value.has(props.handle) && motion.value === 'running') {
    opening.value = true
    openedAt = performance.now()
  }
  opened.value.add(props.handle)
  start()
})
watch(motion, value => {
  if (value === 'running') return
  opening.value = false
  turning.value = false
  pressing.value.clear()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="passport-book-load ppb-root">
    <p class="visually-hidden" role="status">{{ loading ? 'Loading maker passport…' : '' }}</p>
    <div class="passport-book-frame" :aria-busy="loading">
      <Transition name="passport-load">
        <article v-if="loading" key="loading" class="passport-book" aria-hidden="true">
          <span class="ppb-edges" />
          <header class="book-page book-cover pp-paper">
            <LoadingSkeleton :width="7" :height="0.75" />
            <div class="ppb-id-body">
              <div class="ppb-photo"><LoadingSkeleton class="ppb-photo-skeleton" shape="block" /></div>
              <div class="ppb-fields">
                <div class="cover-name"><LoadingSkeleton :width="14" :height="1.75" /></div>
                <LoadingSkeleton :lines="2" />
                <LoadingSkeleton class="placeholder-number" :width="9" :height="1.5" />
              </div>
            </div>
          </header>
          <section class="book-page pp-paper">
            <LoadingSkeleton :width="9" :height="1.5" />
            <div class="book-intro">
              <LoadingSkeleton :width="14" :height="1.5" />
            </div>
            <ol class="stamp-list">
              <li v-for="{ id } in WEEKS" :key="id" :class="{ 'warm-up': id === 0 }">
                <div class="stamp-space"><LoadingSkeleton shape="block" :width="3" :height="1.75" /></div>
                <div class="stamp-copy placeholder-copy"><LoadingSkeleton :lines="3" /></div>
              </li>
            </ol>
          </section>
          <section class="book-page pp-paper rewards-page">
            <LoadingSkeleton :width="10" :height="1.5" />
            <ul class="reward-strip">
              <li v-for="slotNumber in 4" :key="slotNumber"><LoadingSkeleton :lines="2" /></li>
            </ul>
          </section>
        </article>
        <article v-else key="book" class="passport-book" :class="{ 'book-opening': opening }" aria-label="Maker passport">
          <!-- Page edges at the fore-edge, between the pages and the board. -->
          <span class="ppb-edges" aria-hidden="true" />
          <!-- The closed front cover: only while the book opens, then turned away on the spine. -->
          <div v-if="opening" class="ppb-front" aria-hidden="true">
            <PassportCover />
            <span class="ppb-front-inside" />
            <span class="ppb-front-edge" />
          </div>
          <span v-if="opening" class="ppb-cast" aria-hidden="true" />

          <header class="book-page book-cover pp-paper">
            <p class="ppb-page-head" aria-hidden="true"><span>Maker passport</span><span>Type P · MWM</span></p>
            <div class="ppb-id-body" :class="{ 'has-ghost': photoUrl }">
              <button v-if="photoEditable" type="button" class="ppb-photo ppb-photo-key" @click="emit('add-photo')">
                <span class="ppb-photo-frame">
                  <img v-if="photoUrl" :src="photoUrl" alt="" referrerpolicy="no-referrer" decoding="async">
                  <svg v-else viewBox="0 0 60 72" focusable="false" aria-hidden="true">
                    <path d="M30 6v7" /><circle cx="30" cy="5" r="2.6" />
                    <rect x="15" y="13" width="30" height="24" rx="6" />
                    <circle cx="24" cy="25" r="3.2" class="ppb-eye" /><circle cx="36" cy="25" r="3.2" class="ppb-eye" />
                    <path d="M25 31.5h10" /><path d="M26 37v5h8v-5" />
                    <path d="M8 72v-14c0-9 7-16 16-16h12c9 0 16 7 16 16v14" />
                  </svg>
                </span>
                <span class="ppb-photo-action">{{ photoUrl ? 'Change photo' : 'Add your photo' }}</span>
              </button>
              <div v-else class="ppb-photo">
                <span class="ppb-photo-frame">
                  <img v-if="photoUrl" :src="photoUrl" alt="" referrerpolicy="no-referrer" decoding="async">
                  <svg v-else viewBox="0 0 60 72" focusable="false" aria-hidden="true">
                    <path d="M30 6v7" /><circle cx="30" cy="5" r="2.6" />
                    <rect x="15" y="13" width="30" height="24" rx="6" />
                    <circle cx="24" cy="25" r="3.2" class="ppb-eye" /><circle cx="36" cy="25" r="3.2" class="ppb-eye" />
                    <path d="M25 31.5h10" /><path d="M26 37v5h8v-5" />
                    <path d="M8 72v-14c0-9 7-16 16-16h12c9 0 16 7 16 16v14" />
                  </svg>
                </span>
              </div>
              <div class="ppb-fields">
                <p class="ppb-field-label" aria-hidden="true">Name</p>
                <div class="cover-name"><h2 class="display-2" :class="{ 'long-name': name.length > 48 }">{{ name }}</h2></div>
                <dl class="ppb-data">
                  <div><dt>Handle</dt><dd>@{{ handle }}</dd></div>
                  <div v-if="location"><dt>From</dt><dd>{{ location }}</dd></div>
                  <div class="ppb-data-wide"><dt>Passport number</dt><dd class="ppb-number">{{ passportNumber }}</dd></div>
                </dl>
              </div>
              <!-- The ghost image: a small faded repeat of the photo, as on real data pages. -->
              <img v-if="photoUrl" class="ppb-ghost" :src="photoUrl" alt="" aria-hidden="true" referrerpolicy="no-referrer" decoding="async">
            </div>
            <p class="pp-mrz" aria-hidden="true"><span v-for="line in mrz" :key="line">{{ line }}</span></p>
          </header>

          <section ref="stampsEl" class="book-page pp-paper ppb-stamps" :class="{ 'is-turning': turning }" aria-label="Weekly stamps">
            <!-- The page before turns away on the spine to show this one. -->
            <div v-if="turning" class="ppb-leaf pp-paper" aria-hidden="true" :style="{ '--ppb-leaf-delay': leafDelay }"
              @animationend.self="turning = false">
              <span class="ppb-leaf-shade" />
            </div>
            <div class="ppb-head-row">
              <h3 class="page-heading">Weekly stamps</h3>
              <button v-if="canReplay" type="button" class="ppb-replay" @click="replay">Replay</button>
            </div>
            <div class="book-intro">
              <InkPad v-if="pressing.size" ref="padRef" class="ppb-pad" :style="padStyle" />
              <p v-if="!disqualified" class="page-summary">
                <strong>{{ milestone }} of 4</strong> {{ published ? 'challenge builds published' : 'challenge builds accepted' }}
              </p>
              <p v-if="published && !stamps.length" class="page-note">No stamps have been published yet.</p>
              <p v-else-if="!published && !disqualified && !states?.length && !stamps.length" class="page-note">
                Your first stamp appears here when a reviewer accepts your build.
                <NuxtLink to="/makewithmakey/challenges/0">Browse the challenges</NuxtLink>
              </p>
            </div>
            <ol class="stamp-list" role="list">
              <li v-for="({ id, title, stamp, state }, i) in weeks" :key="id" :data-entry="stamp?.entry_id"
                :class="{ 'warm-up': id === 0, stamped: stamp, 'is-pressing': stamp && pressing.has(stamp.entry_id) }"
                :style="{ '--stamp-i': i, '--pp-delay': stamp && pressDelay.get(stamp.entry_id), ...(stamp ? stampVars(stamp.entry_id) : {}) }">
                <span v-if="stamp && newIds.has(stamp.entry_id)" class="ppb-new" :class="{ 'is-fresh': pressing.has(stamp.entry_id) }" aria-hidden="true">New</span>
                <div class="stamp-space" aria-hidden="true">
                  <span v-if="stamp" class="pp-stamp-wrap" :class="[`pp-ink--${STAMP_LOOK[id].ink}`, { 'pp-punching': pressing.has(stamp.entry_id) }]">
                    <span class="pp-lift" />
                    <span class="pp-ink" :class="[`pp-ink--${STAMP_LOOK[id].shape}`, `pp-ink--${STAMP_LOOK[id].ink}`]"
                      @animationend.self="pressing.delete(stamp.entry_id)">
                      <span>{{ short(id) }}</span>
                      <span class="pp-ink-mid">W{{ id }}</span>
                      <span>{{ stampLine(stamp) }}</span>
                    </span>
                    <span v-for="([dx, dy, size], k) in STAMP_LOOK[id].specks" :key="k" class="pp-speck"
                      :style="{ '--pp-dx': dx, '--pp-dy': dy, '--pp-s': size }" />
                  </span>
                  <template v-if="stamp && pressing.has(stamp.entry_id)">
                    <span class="pp-tool-shadow" />
                    <StampTool :class="`pp-ink--${STAMP_LOOK[id].ink}`" />
                  </template>
                </div>
                <div class="stamp-copy">
                  <div class="stamp-meta">
                    <span class="label">Week {{ id }}</span>
                    <span class="stamp-status" :data-status="stamp ? 'stamped' : state">
                      {{ stamp ? 'Stamped' : state ? statuses[state] : published ? 'No public stamp' : 'Unstamped' }}
                    </span>
                    <span v-if="stamp && newIds.has(stamp.entry_id)" class="visually-hidden">New stamp</span>
                  </div>
                  <NuxtLink v-if="stamp && published" :to="`/makewithmakey/entry/${stamp.entry_id}`" class="build-link">{{ title }}</NuxtLink>
                  <strong v-else class="build-title">{{ title }}</strong>
                  <p v-if="stamp?.stamped_at" class="stamp-detail">
                    <time v-if="stamp.stamped_at" :datetime="stamp.stamped_at">{{ date.format(new Date(stamp.stamped_at)) }}</time>
                  </p>
                </div>
              </li>
            </ol>
          </section>

          <section class="book-page pp-paper rewards-page" aria-label="Passport rewards">
            <h3 class="page-heading">{{ published ? 'Published rewards' : 'Passport rewards' }}</h3>
            <p v-if="disqualified" class="page-summary">Rewards are withheld while your account is disqualified.</p>
            <template v-else>
              <ul class="reward-strip" role="list">
                <li v-for="reward in REWARDS" :key="reward.builds" :class="{ earned: milestone >= reward.builds }">
                  <strong>{{ reward.reward }}</strong>
                  <span>{{ milestone >= reward.builds ? 'Earned' : `${reward.builds} ${published ? 'published' : 'accepted'} build${reward.builds > 1 ? 's' : ''}` }}</span>
                </li>
              </ul>
              <p class="page-note">{{ TOP_PRIZE.text }}</p>
              <p v-if="finisher && !published" class="page-note">Finishers can demo their builds in the Make with Makey zone at Maker Faire Kochi.</p>
            </template>
          </section>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.passport-book-load {
  /* The turning cover may swing a little past the book; never the page. */
  overflow-x: clip;
}
.passport-book-frame { position: relative; }

/* ── The open book: a campaign-blue board (the inside of the cover) with the
   pages laid on it, the spine on the left, page edges at the right. ───── */
.passport-book {
  position: relative;
  --book-padding: clamp(0.875rem, 3vw, 2rem);
  display: grid;
  gap: 0.3125rem;
  min-width: 0;
  --ppb-spine: clamp(0.875rem, 2.4vw, 1.25rem);
  padding: 0.5rem clamp(0.625rem, 2vw, 0.875rem) 0.625rem var(--ppb-spine);
  border-radius: 0.5rem 1rem 1rem 0.5rem;
  background:
    repeating-linear-gradient(0deg, rgb(255 255 255 / 0.035) 0 0.0625rem, transparent 0.0625rem 0.1875rem),
    repeating-linear-gradient(90deg, rgb(8 4 60 / 0.08) 0 0.0625rem, transparent 0.0625rem 0.1875rem),
    #2414C2;
  box-shadow:
    0 0.125rem 0.25rem rgb(20 12 90 / 0.22),
    0 1.5rem 2.5rem -1.25rem rgb(20 12 90 / 0.5);
  overflow-wrap: anywhere;
}
/* The spine: a rounded board edge, lit along its crown. */
.passport-book::before {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  inline-size: var(--ppb-spine);
  border-radius: 0.5rem 0 0 0.5rem;
  background: linear-gradient(to right, #150A7C, #2F1DE0 40%, #2414C2 62%, #170B8C);
  box-shadow: inset -0.0625rem 0 0 rgb(0 0 0 / 0.3);
  pointer-events: none;
  content: '';
}
.ppb-edges {
  position: absolute;
  inset-block: 0.875rem 1rem;
  inset-inline-end: 0.1875rem;
  inline-size: clamp(0.375rem, 1.2vw, 0.5625rem);
  border-radius: 0 0.25rem 0.25rem 0;
  background: repeating-linear-gradient(to right, var(--color-white) 0 0.0625rem, #C9C3F5 0.0625rem 0.125rem);
  pointer-events: none;
}
.book-page {
  container: passport-page / inline-size;
  position: relative;
  min-width: 0;
  padding: var(--book-padding);
  border-radius: 0.25rem 0.5rem 0.5rem 0.25rem;
  box-shadow: 0.125rem 0 0 #E4E0FB, 0.25rem 0.0625rem 0 #CFC9F6;
}
/* The gutter: each page darkens toward the spine. */
.book-page::after {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  inline-size: 1.5rem;
  border-radius: inherit;
  background: linear-gradient(to right, rgb(34 34 34 / 0.13), transparent);
  pointer-events: none;
  content: '';
}

/* ── Identity page ─────────────────────────────────────────────────────── */
.ppb-page-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  margin: 0 0 0.875rem;
  padding-bottom: 0.5rem;
  border-bottom: 0.0625rem solid rgb(43 25 217 / 0.25);
  color: var(--field-blue);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.ppb-id-body {
  position: relative;
  display: grid;
  grid-template-columns: clamp(5rem, 24cqi, 8.5rem) minmax(0, 1fr);
  align-items: start;
  gap: clamp(0.75rem, 3cqi, 1.5rem);
}
.ppb-photo {
  display: grid;
  gap: 0.25rem;
  justify-items: center;
  min-width: 0;
}
.ppb-photo-frame {
  display: grid;
  place-items: end center;
  inline-size: 100%;
  aspect-ratio: 35 / 45;
  overflow: hidden;
  border: 0.0625rem solid rgb(43 25 217 / 0.45);
  border-radius: 0.1875rem;
  background: rgb(43 25 217 / 0.07);
}
.ppb-photo-frame img {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}
.ppb-photo-frame svg {
  inline-size: 86%;
  fill: none;
  stroke: var(--field-blue);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.55;
}
.ppb-photo-frame .ppb-eye { fill: var(--field-blue); stroke: none; }
.ppb-photo-skeleton { display: block; inline-size: 100%; block-size: auto; aspect-ratio: 35 / 45; }
.ppb-photo-key {
  min-block-size: max(44px, 2.75rem);
  padding: 0;
  border: 0;
  border-radius: 0.25rem;
  background: none;
  color: var(--field-blue);
  font: inherit;
  cursor: pointer;
}
.ppb-photo-key:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
.ppb-photo-action {
  display: inline-flex;
  align-items: center;
  min-block-size: max(44px, 2.75rem);
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.ppb-photo-key .ppb-photo-frame { transition: border-color 150ms ease-out; }
@media (hover: hover) {
  .ppb-photo-key:hover .ppb-photo-frame { border-color: var(--field-blue); }
  .ppb-photo-key:hover .ppb-photo-action { text-decoration-thickness: 0.15em; }
}
.ppb-photo-key:focus-visible .ppb-photo-action { text-decoration-thickness: 0.15em; }
.ppb-fields { min-width: 0; }
.has-ghost .ppb-fields { padding-inline-end: 3.5rem; }
.ppb-ghost {
  position: absolute;
  inset-block-end: 0;
  inset-inline-end: 0;
  inline-size: 2.75rem;
  aspect-ratio: 35 / 45;
  object-fit: cover;
  filter: grayscale(1) contrast(0.8);
  opacity: 0.22;
  mix-blend-mode: multiply;
}
.ppb-field-label, .ppb-data dt {
  color: var(--pn-label);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cover-name { display: grid; align-items: center; min-block-size: 2.75rem; margin-block: 0.125rem 0.625rem; }
.book-cover .display-2 { color: var(--field-blue); font-size: min(2.5rem, 8.5cqi); text-transform: uppercase; }
.book-cover .long-name { font-size: min(1.5rem, 6.5cqi); }
.ppb-data {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: 0.625rem 1rem;
  margin: 0;
}
.ppb-data-wide { grid-column: 1 / -1; }
.ppb-data dd { margin: 0.125rem 0 0; color: var(--pn-ink); font-weight: 600; line-height: 1.3; }
.ppb-data .ppb-number {
  color: var(--field-blue);
  font: 400 min(1.75rem, 7cqi) / var(--lh-display) var(--font-panel);
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}
.placeholder-number { margin-top: 0.75rem; }
.book-cover .pp-mrz {
  margin-top: 1.125rem;
  padding-top: 0.625rem;
  border-top: 0.0625rem dashed rgb(34 34 34 / 0.3);
  font-size: min(0.75rem, 2.1cqi);
}
@container passport-page (max-width: 20rem) {
  .ppb-id-body { grid-template-columns: minmax(0, 1fr); }
  .ppb-photo { justify-self: start; inline-size: 6.5rem; }
  .ppb-ghost { display: none; }
  .has-ghost .ppb-fields { padding-inline-end: 0; }
}

/* ── Stamp and reward pages ────────────────────────────────────────────── */
.ppb-head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 1rem;
  min-block-size: max(44px, 2.75rem);
}
.ppb-replay {
  min-block-size: max(44px, 2.75rem);
  padding: 0 0.25rem;
  border: 0;
  background: none;
  color: var(--field-blue);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  text-transform: uppercase;
  cursor: pointer;
}
.ppb-replay:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
.book-intro {
  position: relative;
  min-block-size: 2.75rem;
  padding-top: 0.375rem;
  /* The ink pad's parking spot while stamps are punched. */
  padding-inline-end: 4.75rem;
}
:deep(.ppb-pad) { inset-block-start: 1.25rem; inset-inline-end: 0.25rem; }
.book-intro .page-summary { margin-top: 0; }
.page-heading { color: var(--field-blue); font: 400 min(1.5rem, 8cqi) / var(--lh-display) var(--font-panel); }
.page-summary { margin-top: 0.375rem; }
.page-note { margin-top: 0.625rem; color: var(--pn-label); font-size: 0.9375rem; }
.book-page a {
  display: inline-flex;
  align-items: center;
  min-height: max(44px, 2.75rem);
  color: var(--field-blue);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
.stamp-list, .reward-strip { list-style: none; display: grid; gap: 0.625rem; margin: 1rem 0 0; padding: 0; }
.stamp-list li {
  position: relative;
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  align-items: start;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 0.0625rem solid var(--pn-label);
  background: rgb(255 255 255 / 0.4);
}
.stamp-list li.is-pressing { z-index: 3; }
.stamp-list .stamped { border-color: var(--field-blue); background: rgb(255 255 255 / 0.6); }
.stamp-space {
  display: grid;
  place-items: center;
  min-height: 5.5rem;
  border: 0.125rem dashed rgb(43 25 217 / 0.35);
  border-radius: 0.375rem;
  position: relative;
  /* Stamp size: the round stamp is 8.4 of these across. */
  --pp-scale: 0.6rem;
}
.stamp-copy { min-block-size: 4.625rem; }
.placeholder-copy { display: grid; align-items: center; }
.stamped .stamp-space { border-color: transparent; }
.stamp-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; }
.stamp-meta .label { margin: 0; }
.stamp-status {
  padding: 0.125rem 0.375rem;
  border: 0.0625rem solid currentColor;
  border-radius: 0.25rem;
  color: var(--pn-label);
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}
.stamp-status[data-status='stamped'] { background: var(--field-blue); color: var(--on-blue); }
.stamp-status[data-status='pending_review'] { color: var(--field-blue); }
.stamp-status[data-status='requires_action'] { background: var(--field-yellow); color: var(--pn-ink); }
.stamp-status[data-status='rejected'] { background: var(--pn-ink); color: var(--on-blue); }
.build-title { display: block; margin-top: 0.375rem; }
.build-link { font-weight: 700; }
.stamp-detail { margin-top: 0.25rem; font-size: 0.875rem; color: var(--pn-label); }
/* The NEW tab: a small red flag on the slot's top edge, clear of every word. */
.ppb-new {
  position: absolute;
  z-index: 1;
  inset-block-start: -0.5625rem;
  inset-inline-start: 0.75rem;
  padding: 0.0625rem 0.4375rem;
  border-radius: 0.25rem 0.25rem 0.25rem 0;
  background: var(--color-red-cta);
  box-shadow: 0 0.125rem 0.25rem rgb(120 8 14 / 0.3);
  color: var(--color-white);
  font: 700 0.6875rem / 1.35 var(--font-readout);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.reward-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.reward-strip li { display: grid; align-content: start; gap: 0.25rem; min-block-size: 4.75rem; padding: 0.75rem; border-top: 0.1875rem solid var(--pn-label); }
.reward-strip li:not(.earned) { background: rgb(255 255 255 / 0.6); }
.reward-strip li.earned { background: var(--field-yellow); border-color: var(--field-blue); }
.reward-strip span { color: var(--pn-label); font-size: 0.875rem; }
/* Narrow page: the words first, the stamp in its own row under them. */
@container passport-page (max-width: 22rem) {
  .stamp-list li { grid-template-columns: minmax(0, 1fr); gap: 0.5rem; padding: 0.625rem; }
  .stamp-space { order: 1; min-height: 5rem; }
  .stamp-copy { min-block-size: 0; }
  li:not(.stamped) .stamp-space { min-height: 3rem; }
}
@container passport-page (min-width: 36rem) {
  .stamp-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .warm-up { grid-column: 1 / -1; }
}
@container passport-page (min-width: 34rem) {
  .reward-strip { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>

<style>
/* Unscoped on purpose: a scoped `:global(html…) .x` keeps only the html part.
   Everything is prefixed with .ppb-root (this component's root). Final state
   is the default; motion runs only under no-preference AND data-motion=running. */
.ppb-root .passport-load-leave-active { position: absolute; inset: 0; pointer-events: none; }
html:not([data-motion='running']) .ppb-root .passport-load-leave-active { display: none; }
@media (prefers-reduced-motion: reduce) {
  .ppb-root .passport-load-leave-active { display: none; }
}

/* Pieces that only exist during motion; hidden unless their animation runs. */
.ppb-root .ppb-front {
  position: absolute;
  z-index: 3;
  inset: 0;
  border-radius: 0.5rem 1rem 1rem 0.5rem;
  transform-style: preserve-3d;
  visibility: hidden;
  pointer-events: none;
}
.ppb-root .ppb-front-inside {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background:
    repeating-radial-gradient(circle at 0% 0%, transparent 0 0.56rem, rgb(43 25 217 / 0.08) 0.56rem 0.61rem),
    #E9E6FC;
  transform: rotateY(180deg);
  backface-visibility: hidden;
}
/* The board's thickness, seen as it rises. */
.ppb-root .ppb-front-edge {
  position: absolute;
  inset-block: 0.25rem;
  inset-inline-end: 0;
  inline-size: 0.3125rem;
  background: linear-gradient(#1C0F9E, #10075F);
  transform-origin: right center;
  transform: rotateY(-90deg);
}
.ppb-root .ppb-cast {
  position: absolute;
  z-index: 2;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(to right, rgb(12 6 70 / 0.5), rgb(12 6 70 / 0.14) 45%, transparent 85%);
  opacity: 0;
  pointer-events: none;
}
.ppb-root .ppb-leaf {
  position: absolute;
  z-index: 4;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0.25rem 0 0.5rem rgb(20 12 90 / 0.15);
  transform-origin: left center;
  backface-visibility: hidden;
  visibility: hidden;
  pointer-events: none;
}
.ppb-root .ppb-leaf-shade {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(to right, rgb(24 24 24 / 0.45), rgb(24 24 24 / 0.1) 70%, transparent);
  opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .ppb-root :is(.passport-load-enter-active, .passport-load-leave-active) {
    transition: opacity 200ms ease-out;
  }
  html[data-motion='running'] .ppb-root :is(.passport-load-enter-from, .passport-load-leave-to) { opacity: 0; }

  /* Opening: the cover lifts a little off the pages (150ms), then turns on
     the spine and is gone by 1150ms; the slots settle in as it passes upright. */
  html[data-motion='running'] .ppb-root .passport-book.book-opening {
    perspective: 150rem;
    perspective-origin: 50% 22rem;
  }
  html[data-motion='running'] .ppb-root .book-opening .ppb-front {
    transform-origin: left center;
    animation: ppb-cover-open 1000ms linear 150ms backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .ppb-cover-sheen {
    animation: ppb-sheen 650ms cubic-bezier(0.25, 0.6, 0.3, 1) 150ms backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .ppb-cover-shade {
    animation: ppb-shade 1000ms linear 150ms backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .ppb-cast {
    animation: ppb-cast 1000ms linear 150ms backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .stamp-list li:not(:focus-within) {
    animation: passport-slot-in 300ms var(--ease-out, ease-out) calc(620ms + var(--stamp-i) * 60ms) backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .stamp-status {
    animation: passport-ink-in 240ms var(--ease-out, ease-out) calc(740ms + var(--stamp-i) * 60ms) backwards;
  }
  html[data-motion='running'] .ppb-root .book-opening .reward-strip li {
    animation: passport-reward-in 300ms var(--ease-out, ease-out) calc(860ms + var(--reward-i, 0) * 60ms) backwards;
  }

  /* A page turns on the spine to the stamp page. */
  html[data-motion='running'] .ppb-root .ppb-stamps.is-turning {
    perspective: 150rem;
    perspective-origin: 50% 12rem;
  }
  html[data-motion='running'] .ppb-root .ppb-leaf {
    animation: ppb-leaf-flip 700ms cubic-bezier(0.45, 0.05, 0.25, 1) var(--ppb-leaf-delay, 0ms) backwards;
  }
  html[data-motion='running'] .ppb-root .ppb-leaf-shade {
    animation: ppb-shade 700ms linear var(--ppb-leaf-delay, 0ms) backwards;
  }

  /* The punch itself: passport-stamp.css (.pp-tool, .pp-pad, .pp-punching).
     The slot dips 2px at the impact; a NEW tab flips up after it. */
  html[data-motion='running'] .ppb-root .stamp-list li.is-pressing {
    animation: pp-jolt 200ms var(--ease-out, ease-out) calc(var(--pp-delay, 0ms) + 390ms);
  }
  html[data-motion='running'] .ppb-root .book-opening .stamp-list li.is-pressing:not(:focus-within) {
    animation:
      passport-slot-in 300ms var(--ease-out, ease-out) calc(620ms + var(--stamp-i) * 60ms) backwards,
      pp-jolt 200ms var(--ease-out, ease-out) calc(var(--pp-delay, 0ms) + 390ms);
  }
  html[data-motion='running'] .ppb-root .ppb-new.is-fresh {
    transform-origin: 0 100%;
    animation: ppb-tab-in 420ms linear calc(var(--pp-delay, 0ms) + 450ms) backwards;
  }
}
.ppb-root .reward-strip li:nth-child(2) { --reward-i: 1; }
.ppb-root .reward-strip li:nth-child(3) { --reward-i: 2; }
.ppb-root .reward-strip li:nth-child(4) { --reward-i: 3; }

@keyframes passport-slot-in { from { opacity: 0; transform: translateY(0.3rem); } }
@keyframes passport-ink-in { from { opacity: 0; } }
@keyframes passport-reward-in { from { opacity: 0; transform: scale(0.96); } }

@keyframes ppb-cover-open {
  0% { visibility: visible; transform: rotateY(0deg) translateZ(0); animation-timing-function: cubic-bezier(0.3, 0, 0.2, 1); }
  16% { visibility: visible; transform: rotateY(-7deg) translateZ(0.75rem); animation-timing-function: cubic-bezier(0.5, 0, 0.25, 1); }
  100% { visibility: hidden; transform: rotateY(-180deg) translateZ(0.75rem); }
}
@keyframes ppb-sheen {
  from { opacity: 0; translate: -45% 0; }
  25% { opacity: 1; }
  to { opacity: 0; translate: 45% 0; }
}
@keyframes ppb-shade {
  0%, 16% { opacity: 0; }
  60%, 100% { opacity: 1; }
}
@keyframes ppb-cast {
  0% { opacity: 0; }
  16% { opacity: 0.9; }
  55% { opacity: 0.55; }
  100% { opacity: 0; }
}
@keyframes ppb-leaf-flip {
  from { visibility: visible; transform: rotateY(0deg); }
  to { visibility: hidden; transform: rotateY(-180deg); }
}
@keyframes ppb-tab-in {
  0% { opacity: 0; transform: translateY(0.375rem) scale(0.4) rotate(-8deg); animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  65% { opacity: 1; transform: translateY(-0.0625rem) scale(1.1) rotate(1deg); animation-timing-function: ease-out; }
  100% { opacity: 1; transform: none; }
}
</style>
