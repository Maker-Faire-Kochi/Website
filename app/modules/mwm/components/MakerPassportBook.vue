<script setup lang="ts">
import { WEEKS, type WeekId } from '~~/shared/mwm/schedule'
import type { EntryStatus, PassportStamp } from '~~/shared/mwm/types'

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
}>(), {
  name: '', handle: '', passportNumber: '', stamps: () => [], stickerWeeks: () => [], milestone: 0,
})
const statuses: Record<EntryStatus, string> = {
  pending_review: 'Pending review', requires_action: 'Requires action', rejected: 'Rejected', accepted: 'Accepted',
}
const weeks = computed(() => WEEKS.map(week => ({
  ...week, stamp: props.stamps.find(stamp => stamp.week === week.id),
  state: props.states?.find(state => state.week === week.id)?.status,
})))
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const seen = useState('mwm-stamps-pressed', () => new Set<string>())
const opened = useState('mwm-passport-books-opened', () => new Set<string>())
const opening = ref(false)
const pressing = ref(new Set<string>())
const { state: motion } = useMotion()
const SEVEN_DAYS = 7 * 86_400_000

function queueStamps() {
  const now = Date.now()
  for (const { entry_id, stamped_at } of props.stamps) {
    const age = now - Date.parse(stamped_at ?? '')
    if (age >= 0 && age <= SEVEN_DAYS && !seen.value.has(entry_id)) {
      seen.value.add(entry_id)
      if (motion.value === 'running') pressing.value.add(entry_id)
    }
  }
}

onMounted(() => {
  if (props.loading) return
  opening.value = !opened.value.has(props.handle) && motion.value === 'running'
  opened.value.add(props.handle)
  queueStamps()
})
watch(() => [props.loading, props.stamps], () => {
  if (props.loading) return
  opened.value.add(props.handle)
  queueStamps()
})
watch(motion, value => {
  if (value === 'running') return
  opening.value = false
  pressing.value.clear()
})
</script>

<template>
  <div class="passport-book-load">
    <p class="visually-hidden" role="status">{{ loading ? 'Loading maker passport…' : '' }}</p>
    <div class="passport-book-frame" :aria-busy="loading">
      <Transition name="passport-load">
        <article v-if="loading" key="loading" class="passport-book" aria-hidden="true">
          <header class="book-cover">
            <LoadingSkeleton :width="7" :height="1" />
            <div class="cover-name"><LoadingSkeleton :width="16" :height="1.75" /></div>
            <LoadingSkeleton :width="10" :height="1.5" />
            <div class="book-number">
              <LoadingSkeleton :width="8" :height="1" />
              <LoadingSkeleton class="placeholder-number" :width="10" :height="1.75" />
            </div>
          </header>
          <section class="book-page">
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
          <section class="book-page rewards-page">
            <LoadingSkeleton :width="10" :height="1.5" />
            <ul class="reward-strip">
              <li v-for="slotNumber in 4" :key="slotNumber"><LoadingSkeleton :lines="2" /></li>
            </ul>
          </section>
        </article>
        <article v-else key="book" class="passport-book" :class="{ 'book-opening': opening }" aria-label="Maker passport">
          <header class="book-cover">
            <p class="label">Maker passport</p>
            <div class="cover-name"><h2 class="display-2" :class="{ 'long-name': name.length > 48 }">{{ name }}</h2></div>
            <p class="maker-handle">@{{ handle }}<span v-if="location"> · {{ location }}</span></p>
            <dl class="book-number">
              <dt class="label">Passport number</dt>
              <dd>{{ passportNumber }}</dd>
            </dl>
          </header>

          <section class="book-page" aria-label="Weekly stamps">
            <h3 class="page-heading">Weekly stamps</h3>
            <div class="book-intro">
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
              <li v-for="({ id, title, stamp, state }, i) in weeks" :key="id"
                :class="{ 'warm-up': id === 0, stamped: stamp }" :style="{ '--stamp-i': i }">
                <div class="stamp-space" aria-hidden="true">
                  <span v-if="stamp" class="stamp-imprint" :class="{ press: pressing.has(stamp.entry_id) }"
                    @animationend="pressing.delete(stamp.entry_id)">Stamped</span>
                </div>
                <div class="stamp-copy">
                  <div class="stamp-meta">
                    <span class="label">Week {{ id }}</span>
                    <span class="stamp-status" :data-status="stamp ? 'stamped' : state">
                      {{ stamp ? 'Stamped' : state ? statuses[state] : published ? 'No public stamp' : 'Unstamped' }}
                    </span>
                  </div>
                  <NuxtLink v-if="stamp && published" :to="`/makewithmakey/entry/${stamp.entry_id}`" class="build-link">{{ title }}</NuxtLink>
                  <strong v-else class="build-title">{{ title }}</strong>
                  <p v-if="stamp?.stamped_at || stamp?.on_time" class="stamp-detail">
                    <time v-if="stamp.stamped_at" :datetime="stamp.stamped_at">{{ date.format(new Date(stamp.stamped_at)) }}</time>
                    <span v-if="stamp.on_time">{{ stamp.stamped_at ? ' · ' : '' }}On-time sticker</span>
                  </p>
                </div>
              </li>
            </ol>
          </section>

          <section class="book-page rewards-page" aria-label="Passport rewards">
            <h3 class="page-heading">{{ published ? 'Published rewards' : 'Passport rewards' }}</h3>
            <p v-if="disqualified" class="page-summary">Rewards are withheld while your account is disqualified.</p>
            <template v-else>
              <ul class="reward-strip" role="list">
                <li class="earned"><strong>Starter badge</strong><span>Earned at registration</span></li>
                <li :class="{ earned: helloMaker }">
                  <strong>Hello Maker</strong><span>{{ helloMaker ? 'Earned' : published ? 'No public stamp' : 'Submit Week 0' }}</span>
                </li>
                <li :class="{ earned: stickerWeeks.length }">
                  <strong>On-time stickers</strong>
                  <span>{{ stickerWeeks.length ? `Week ${stickerWeeks.join(', ')}` : published ? 'None published yet' : '0 of 4 earned' }}</span>
                </li>
                <li :class="{ earned: finisher }">
                  <strong>Finisher</strong><span>{{ finisher ? 'Earned' : published ? '4 published builds' : '4 accepted builds' }}</span>
                </li>
              </ul>
              <p v-if="milestone >= 1" class="page-note">
                Badge level-up earned<template v-if="milestone >= 2"> · Make with Makey sticker pack earned</template>.
              </p>
              <p v-if="finisher && !published" class="page-note">Your Finisher reward includes a badge, a place on the Finishers wall, a Maker Faire Kochi pass and a demo spot in the Make with Makey zone.</p>
            </template>
          </section>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.passport-book-frame { position: relative; }
.passport-book {
  --book-padding: clamp(0.875rem, 3vw, 2rem);
  min-width: 0;
  border: 0.125rem solid var(--field-blue);
  border-left-width: 0.375rem;
  border-radius: 0.25rem 0.875rem 0.875rem 0.25rem;
  box-shadow: 0 0.25rem 0 var(--field-blue);
  background: var(--color-white);
  overflow-wrap: anywhere;
}
.book-cover {
  transform-origin: left center;
  container-type: inline-size;
  border-radius: 0 0.625rem 0 0;
  background: var(--field-blue);
  color: var(--on-blue);
  padding: var(--book-padding);
}
.book-cover .label { color: var(--on-blue-label); }
.cover-name { display: grid; align-items: center; min-block-size: 2.75rem; margin-block: 0.5rem; }
.book-cover .display-2 { color: var(--on-blue); font-size: min(var(--pn-d2), 10cqi); }
.book-cover .long-name { font-size: min(1.625rem, 7.5cqi); }
.book-number { margin-top: 1.25rem; padding-top: 0.875rem; border-top: 0.0625rem solid var(--on-blue-label); }
.book-number dd {
  margin-top: 0.25rem;
  color: var(--on-blue-display);
  font: 400 min(2rem, 7.5cqi) / var(--lh-display) var(--font-panel);
  letter-spacing: 0.04em;
}
.placeholder-number { margin-top: 0.25rem; }
.book-page { container: passport-page / inline-size; padding: var(--book-padding); }
.book-intro { min-block-size: 2rem; padding-top: 0.375rem; }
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
  display: grid;
  grid-template-columns: 4.5rem minmax(0, 1fr);
  align-items: start;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 0.0625rem solid var(--pn-label);
  background: var(--pn-enamel);
}
.stamp-list .stamped { border-color: var(--field-blue); background: var(--color-white); }
.stamp-space {
  display: grid;
  place-items: center;
  min-height: 3.5rem;
  border: 0.0625rem dashed var(--pn-label);
}
.stamp-copy { min-block-size: 4.625rem; }
.placeholder-copy { display: grid; align-items: center; }
.stamped .stamp-space { border-color: transparent; }
.stamp-imprint {
  border: 0.1875rem double currentColor;
  padding: 0.2rem 0.25rem;
  color: var(--field-blue);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  transform: rotate(-8deg);
}
.stamp-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; }
.stamp-meta .label { margin: 0; }
.stamp-status {
  padding: 0.125rem 0.375rem;
  border: 0.0625rem solid currentColor;
  border-radius: 0.25rem;
  color: var(--pn-label);
  font-size: 0.75rem;
  font-weight: 600;
}
.stamp-status[data-status='stamped'] { background: var(--field-blue); color: var(--on-blue); }
.stamp-status[data-status='pending_review'] { color: var(--field-blue); }
.stamp-status[data-status='requires_action'] { background: var(--field-yellow); color: var(--pn-ink); }
.stamp-status[data-status='rejected'] { background: var(--pn-ink); color: var(--on-blue); }
.build-title { display: block; margin-top: 0.375rem; }
.build-link { font-weight: 700; }
.stamp-detail { margin-top: 0.25rem; font-size: 0.875rem; color: var(--pn-label); }
.rewards-page { border-top: 0.125rem solid var(--field-blue); background: var(--pn-enamel); border-radius: 0 0 0.75rem 0; }
.reward-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.reward-strip li { display: grid; align-content: start; gap: 0.25rem; min-block-size: 4.75rem; padding: 0.75rem; border-top: 0.1875rem solid var(--pn-label); }
.reward-strip li.earned { background: var(--field-yellow); border-color: var(--field-blue); }
.reward-strip span { color: var(--pn-label); font-size: 0.875rem; }
@container passport-page (min-width: 28rem) {
  .stamp-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .warm-up { grid-column: 1 / -1; }
}
@container passport-page (min-width: 34rem) {
  .reward-strip { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>

<style>
.passport-book-load .passport-load-leave-active { position: absolute; inset: 0; pointer-events: none; }
html:not([data-motion='running']) .passport-book-load .passport-load-leave-active { display: none; }
@media (prefers-reduced-motion: reduce) {
  .passport-book-load .passport-load-leave-active { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .passport-book-load :is(.passport-load-enter-active, .passport-load-leave-active) {
    transition: opacity 200ms ease-out;
  }
  html[data-motion='running'] .passport-book-load :is(.passport-load-enter-from, .passport-load-leave-to) { opacity: 0; }
  html[data-motion='running'] .passport-book.book-opening .book-cover {
    animation: passport-cover-open 460ms var(--ease-out, ease-out) backwards;
  }
  html[data-motion='running'] .passport-book.book-opening .stamp-list li:not(:focus-within) {
    animation: passport-slot-in 260ms var(--ease-out, ease-out) calc(180ms + var(--stamp-i) * 50ms) backwards;
  }
  html[data-motion='running'] .passport-book.book-opening .stamp-status {
    animation: passport-ink-in 220ms var(--ease-out, ease-out) calc(270ms + var(--stamp-i) * 50ms) backwards;
  }
  html[data-motion='running'] .passport-book .stamp-imprint.press {
    animation: stamp-press 360ms var(--ease-out, ease-out) calc(350ms + var(--stamp-i) * 50ms) backwards;
  }
  html[data-motion='running'] .passport-book.book-opening .reward-strip li {
    animation: passport-reward-in 280ms var(--ease-out, ease-out) calc(420ms + var(--reward-i, 0) * 45ms) backwards;
  }
}
.passport-book .reward-strip li:nth-child(2) { --reward-i: 1; }
.passport-book .reward-strip li:nth-child(3) { --reward-i: 2; }
.passport-book .reward-strip li:nth-child(4) { --reward-i: 3; }

@keyframes passport-cover-open {
  from { transform: perspective(70rem) rotateY(-24deg) scale(0.98); }
  to { transform: perspective(70rem) rotateY(0deg) scale(1); }
}
@keyframes passport-slot-in { from { opacity: 0; transform: translateY(0.3rem); } }
@keyframes passport-ink-in { from { opacity: 0; } }
@keyframes passport-reward-in {
  from { opacity: 0; transform: scale(0.96); }
  70% { opacity: 1; transform: scale(1.02); }
}
@keyframes stamp-press {
  0% { opacity: 0; transform: rotate(-8deg) scale(2); }
  52% { opacity: 0.78; transform: rotate(-8deg) scale(0.92); }
  100% { opacity: 1; transform: rotate(-8deg) scale(1); }
}
</style>
