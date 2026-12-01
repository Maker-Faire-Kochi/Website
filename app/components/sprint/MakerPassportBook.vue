<script setup lang="ts">
import { playPress } from '~/composables/usePanelSound'
import { SPRINT_REWARDS, SPRINT_WEEKS } from '~~/shared/sprint/constants'
import type { SprintPassportPublic, SprintStampPublic } from '~~/shared/sprint/types'

const props = defineProps<{
  passport: SprintPassportPublic
  isOwner?: boolean
}>()

const { state: motion } = useMotion()

type BookPage = 'cover' | 'week-0' | 'week-1' | 'week-2' | 'week-3' | 'week-4' | 'milestones'
const PAGES: { id: BookPage, label: string }[] = [
  { id: 'cover', label: 'Cover' },
  { id: 'week-0', label: 'Hello Maker (W0)' },
  { id: 'week-1', label: 'Week 1' },
  { id: 'week-2', label: 'Week 2' },
  { id: 'week-3', label: 'Week 3' },
  { id: 'week-4', label: 'Week 4' },
  { id: 'milestones', label: 'Milestones' },
]

const currentPage = ref<BookPage>('cover')
const ceremonyPhase = ref<'idle' | 'opening' | 'turning' | 'impact' | 'settled'>('idle')
const ceremonyWeek = ref<number | null>(null)
const liveAnnouncement = ref('')
let timers: ReturnType<typeof setTimeout>[] = []

function clearTimers() {
  for (const t of timers) clearTimeout(t)
  timers = []
}

function stampForWeek(week: number): SprintStampPublic | undefined {
  return props.passport.stamps.find(s => s.week === week)
}

function announce(msg: string) {
  liveAnnouncement.value = ''
  nextTick(() => {
    liveAnnouncement.value = msg
  })
}

function playCeremony(stamp: SprintStampPublic) {
  clearTimers()
  ceremonyWeek.value = stamp.week

  if (motion.value !== 'running') {
    currentPage.value = `week-${stamp.week}` as BookPage
    ceremonyPhase.value = 'settled'
    announce(`Week ${stamp.week} stamp accepted on ${new Date(stamp.stampedAt).toLocaleDateString('en-IN')} in ${stamp.city}.`)
    return
  }

  ceremonyPhase.value = 'opening'
  currentPage.value = 'cover'
  timers.push(setTimeout(() => {
    ceremonyPhase.value = 'turning'
    currentPage.value = `week-${stamp.week}` as BookPage
  }, 420))
  timers.push(setTimeout(() => {
    ceremonyPhase.value = 'impact'
    playPress()
  }, 880))
  timers.push(setTimeout(() => {
    ceremonyPhase.value = 'settled'
    announce(`Week ${stamp.week} stamp accepted on ${new Date(stamp.stampedAt).toLocaleDateString('en-IN')} in ${stamp.city}.`)
  }, 1350))
}

function skipCeremony() {
  clearTimers()
  if (ceremonyWeek.value !== null) {
    currentPage.value = `week-${ceremonyWeek.value}` as BookPage
  }
  ceremonyPhase.value = 'settled'
}

function replayLatestStamp() {
  const latest = props.passport.stamps[props.passport.stamps.length - 1]
  if (latest) playCeremony(latest)
}

onMounted(() => {
  if (!props.isOwner || props.passport.stamps.length === 0) return
  try {
    const key = `mwm-seen-stamps-${props.passport.handle}`
    const seenRaw = localStorage.getItem(key)
    const seen = seenRaw ? (JSON.parse(seenRaw) as number[]) : []
    const unseen = props.passport.stamps.find(s => !seen.includes(s.week))
    if (unseen) {
      playCeremony(unseen)
      const nextSeen = Array.from(new Set([...seen, ...props.passport.stamps.map(s => s.week)]))
      localStorage.setItem(key, JSON.stringify(nextSeen))
    }
  } catch {
    // ignore storage errors
  }
})

onUnmounted(clearTimers)

const hasWeek0 = computed(() => props.passport.stamps.some(s => s.week === 0))
const unlockedRewards = computed(() => {
  const c = props.passport.acceptedCount
  return {
    week0: hasWeek0.value,
    weekly: c >= 1,
    roundBadge: c >= 2,
    pcbBadge: c >= 3,
    tshirt: c >= 4,
  }
})
</script>

<template>
  <div class="passport-book-wrap">
    <div class="visually-hidden" aria-live="polite">{{ liveAnnouncement }}</div>

    <div class="passport-tabs" role="tablist" aria-label="Passport pages">
      <button
        v-for="p in PAGES"
        :key="p.id"
        type="button"
        role="tab"
        class="chip"
        :class="{ 'is-active': currentPage === p.id }"
        :aria-selected="currentPage === p.id"
        @click="currentPage = p.id"
      >
        {{ p.label }}
      </button>
    </div>

    <div v-if="passport.stamps.length > 0" class="ceremony-controls">
      <button type="button" class="chip" @click="replayLatestStamp">Replay stamp ceremony</button>
      <button
        v-if="ceremonyPhase === 'opening' || ceremonyPhase === 'turning' || ceremonyPhase === 'impact'"
        type="button"
        class="chip"
        @click="skipCeremony"
      >
        Skip animation
      </button>
    </div>

    <div
      class="passport-stage"
      :class="[
        `phase-${ceremonyPhase}`,
        { 'is-reduced': motion !== 'running' },
      ]"
    >
      <!-- COVER -->
      <article v-if="currentPage === 'cover'" class="passport-sheet sheet-cover">
        <div class="cover-top">
          <span class="label cover-org">Maker Faire Kochi 2027 · Make with Makey</span>
          <span class="cover-no">{{ passport.passportNumber }}</span>
        </div>
        <h2 class="display cover-title">Maker Passport</h2>
        <dl class="cover-meta">
          <div>
            <dt class="label">Maker</dt>
            <dd>{{ passport.name }}</dd>
          </div>
          <div>
            <dt class="label">Handle</dt>
            <dd>@{{ passport.handle }}</dd>
          </div>
          <div>
            <dt class="label">Location</dt>
            <dd>{{ passport.city }}, {{ passport.district }}</dd>
          </div>
          <div>
            <dt class="label">Stamps earned</dt>
            <dd>{{ passport.stamps.length }} / 5</dd>
          </div>
        </dl>
      </article>

      <!-- WEEK PAGES -->
      <article
        v-else-if="currentPage.startsWith('week-')"
        class="passport-sheet sheet-page"
      >
        <template v-for="w in SPRINT_WEEKS" :key="w.week">
          <div v-if="currentPage === `week-${w.week}`" class="page-inner">
            <div class="page-head">
              <span class="label">{{ w.label }} · {{ w.codename }}</span>
              <span class="label">{{ passport.passportNumber }}</span>
            </div>

            <div class="stamp-zone">
              <template v-if="stampForWeek(w.week)">
                <div
                  class="svg-stamp is-stamped"
                  :class="{ 'is-impact': ceremonyPhase === 'impact' && ceremonyWeek === w.week }"
                >
                  <svg viewBox="0 0 180 180" class="stamp-svg" role="img" :aria-label="`Accepted stamp for ${w.label}`">
                    <circle cx="90" cy="90" r="80" fill="none" stroke="#C4121A" stroke-width="5" />
                    <circle cx="90" cy="90" r="68" fill="none" stroke="#C4121A" stroke-width="2" stroke-dasharray="6 4" />
                    <text x="90" y="64" text-anchor="middle" font-size="14" font-weight="700" fill="#C4121A">MAKE WITH MAKEY</text>
                    <text x="90" y="96" text-anchor="middle" font-size="24" font-weight="800" fill="#2B19D9">STAMPED</text>
                    <text x="90" y="120" text-anchor="middle" font-size="13" font-weight="700" fill="#222222">
                      {{ stampForWeek(w.week)!.city.toUpperCase() }}
                    </text>
                  </svg>
                </div>
                <div class="stamp-details">
                  <h3 class="display-3">{{ stampForWeek(w.week)!.projectTitle }}</h3>
                  <p class="stamp-meta">
                    Accepted on {{ new Date(stampForWeek(w.week)!.stampedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }) }} · {{ stampForWeek(w.week)!.city }}
                  </p>
                </div>
              </template>

              <template v-else>
                <div class="svg-stamp is-unearned">
                  <svg viewBox="0 0 180 180" class="stamp-svg" role="img" :aria-label="`Unearned stamp slot for ${w.label}`">
                    <circle cx="90" cy="90" r="80" fill="none" stroke="#5A6169" stroke-width="3" stroke-dasharray="8 6" />
                    <text x="90" y="94" text-anchor="middle" font-size="15" font-weight="700" fill="#5A6169">UNEARNED</text>
                  </svg>
                </div>
                <p class="stamp-empty">Submit an accepted {{ w.label }} build to earn this stamp.</p>
              </template>
            </div>
          </div>
        </template>
      </article>

      <!-- MILESTONES PAGE -->
      <article v-else class="passport-sheet sheet-page">
        <div class="page-head">
          <span class="label">Physical Rewards · Claim at Maker Faire Kochi</span>
          <span class="label">{{ passport.acceptedCount }} / 4 challenges</span>
        </div>

        <ol class="milestone-list">
          <li
            v-for="r in SPRINT_REWARDS"
            :key="r.id"
            class="milestone-row"
            :class="{
              'is-earned':
                (r.id === 'week0-sticker' && unlockedRewards.week0) ||
                (r.id === 'challenge-sticker' && unlockedRewards.weekly) ||
                (r.id === 'round-badge' && unlockedRewards.roundBadge) ||
                (r.id === 'pcb-badge' && unlockedRewards.pcbBadge) ||
                (r.id === 'tshirt' && unlockedRewards.tshirt),
            }"
          >
            <div>
              <span class="label">{{ r.threshold }}</span>
              <strong class="milestone-name">{{ r.reward }}</strong>
            </div>
            <span class="milestone-badge">
              {{
                (r.id === 'week0-sticker' && unlockedRewards.week0) ||
                (r.id === 'challenge-sticker' && unlockedRewards.weekly) ||
                (r.id === 'round-badge' && unlockedRewards.roundBadge) ||
                (r.id === 'pcb-badge' && unlockedRewards.pcbBadge) ||
                (r.id === 'tshirt' && unlockedRewards.tshirt)
                  ? 'Unlocked'
                  : 'Locked'
              }}
            </span>
          </li>
        </ol>
      </article>
    </div>
  </div>
</template>

<style scoped>
.passport-book-wrap {
  display: grid;
  gap: 1.25rem;
}

.passport-tabs,
.ceremony-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip.is-active {
  background: var(--field-blue);
  color: var(--field-yellow);
  border-color: var(--field-blue);
}

.passport-stage {
  perspective: 1200px;
  max-width: 44rem;
}

.passport-sheet {
  padding: 2.25rem;
  border: 3px solid var(--pn-ink);
  box-shadow: 8px 8px 0 var(--pn-ink);
  transform-style: preserve-3d;
  transition: transform 400ms var(--ease-out);
}

.sheet-cover {
  background: var(--field-blue);
  color: var(--on-blue);
}

.cover-top {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  color: var(--on-blue-label);
}

.cover-no {
  font-family: var(--font-readout);
  font-weight: 700;
  font-size: 0.875rem;
  color: var(--field-yellow);
}

.cover-title {
  margin-top: 1.5rem;
  font-size: clamp(2.25rem, 5vw, 3.5rem);
  color: var(--field-yellow);
}

.cover-meta {
  margin: 2rem 0 0;
  padding-top: 1.5rem;
  border-top: 2px solid var(--field-yellow);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.cover-meta dt {
  color: var(--on-blue-label);
}

.cover-meta dd {
  margin: 0.25rem 0 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.sheet-page {
  background: var(--color-white);
  color: var(--pn-ink);
}

.page-head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.9rem;
  border-bottom: 2px solid var(--pn-ink);
}

.stamp-zone {
  padding: 2rem 0 0.5rem;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 1.25rem;
}

.stamp-svg {
  width: 180px;
  height: 180px;
  transform: rotate(-6deg);
}

.phase-opening .passport-sheet {
  transform: rotateY(-12deg);
}

.phase-turning .passport-sheet {
  transform: rotateY(8deg);
}

.phase-impact .passport-sheet {
  animation: stamp-shake 280ms ease-out;
}

.svg-stamp.is-impact .stamp-svg {
  animation: stamp-slam 320ms cubic-bezier(0.2, 0.9, 0.3, 1.15);
}

.is-reduced .passport-sheet,
.is-reduced .stamp-svg {
  animation: none !important;
  transition: none !important;
  transform: none;
}

@keyframes stamp-slam {
  0% { transform: scale(1.65) rotate(-14deg); opacity: 0.4; }
  70% { transform: scale(0.95) rotate(-5deg); opacity: 1; }
  100% { transform: scale(1) rotate(-6deg); opacity: 1; }
}

@keyframes stamp-shake {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-3px, 3px); }
  50% { transform: translate(3px, -2px); }
  75% { transform: translate(-2px, 1px); }
}

.stamp-meta {
  margin-top: 0.45rem;
  color: var(--pn-label);
}

.stamp-empty {
  color: var(--pn-label);
}

.milestone-list {
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
}

.milestone-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--color-hairline);
}

.milestone-name {
  display: block;
  font-family: var(--font-panel);
  font-size: 1.05rem;
}

.milestone-badge {
  padding: 0.25rem 0.65rem;
  border: 1.5px solid var(--pn-ink);
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
}

.milestone-row.is-earned .milestone-badge {
  background: var(--field-blue);
  color: var(--field-yellow);
  border-color: var(--field-blue);
}

@media (max-width: 600px) {
  .cover-meta {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
