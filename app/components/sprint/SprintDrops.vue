<script setup lang="ts">
import type { ChallengeBriefPublic } from '~~/shared/sprint/types'
import { RELEASE_TIME_IST } from '~~/shared/sprint/constants'

const { data } = await useFetch<{ challenges: ChallengeBriefPublic[] }>('/api/sprint/challenges')
const challenges = computed(() => data.value?.challenges ?? [])
const weekZero = computed(() => challenges.value.find(c => c.week === 0) ?? null)
const mainDrops = computed(() => challenges.value.filter(c => c.week >= 1 && c.week <= 4))

const nowMs = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  nowMs.value = Date.now()
  timer = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

function formatCountdown(releaseIso: string): string {
  const diff = new Date(releaseIso).getTime() - nowMs.value
  if (diff <= 0) return 'Unlocking…'
  const d = Math.floor(diff / 86400000)
  const h = Math.floor((diff % 86400000) / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`
}
</script>

<template>
  <section id="drops" class="field field-blue" aria-labelledby="drops-title">
    <div class="wrap">
      <div class="drops-head">
        <div>
          <p class="label drops-eyebrow">02 · The Drops</p>
          <h2 id="drops-title" class="display-2">Week 0 through Week 4.</h2>
        </div>
        <p class="copy drops-note">
          Problem statements stay sealed until {{ RELEASE_TIME_IST }} IST on their release date. All weeks remain open for submission until 20 January 2027, 23:59 IST.
        </p>
      </div>

      <!-- Row 1: Week 0 wide warm-up card (never sealed) -->
      <article v-if="weekZero" class="drop-card is-unlocked drop-card-wide">
        <div class="drop-top">
          <span class="drop-week">{{ weekZero.label }} · Warm-up</span>
          <span class="drop-state label">Open · Kick-off 14 December</span>
        </div>

        <div class="wide-body">
          <div class="wide-main">
            <h3 class="drop-title display-3">{{ weekZero.title }}</h3>
            <p class="drop-summary">{{ weekZero.summary }}</p>
            <p class="drop-summary">
              Everyone learns the submission flow before the real challenges start.
            </p>
          </div>

          <div class="wide-side">
            <p class="label wide-sublabel">Pre-learning activities</p>
            <ul class="wide-list">
              <li>How to start contributing to open source</li>
              <li>How to document projects</li>
              <li>How to get started with hardware and physical spaces</li>
            </ul>
            <div class="wide-foot">
              <NuxtLink :to="`/makewithmakey/challenges/${weekZero.week}`" class="key key-red">
                Read the brief
              </NuxtLink>
            </div>
          </div>
        </div>
      </article>

      <!-- Row 2: Week 1 through Week 4 -->
      <ol class="drops-grid">
        <li
          v-for="c in mainDrops"
          :key="c.week"
          class="drop-card"
          :class="c.unlocked ? 'is-unlocked' : 'is-sealed'"
        >
          <div class="drop-top">
            <span class="drop-week">{{ c.label }}</span>
            <span class="drop-state label">
              {{ c.unlocked ? 'Unlocked' : 'Sealed' }}
            </span>
          </div>

          <template v-if="c.unlocked">
            <h3 class="drop-title display-3">{{ c.title }}</h3>
            <p class="drop-summary">{{ c.summary }}</p>
            <div class="drop-foot">
              <span class="drop-date">Released {{ c.releaseDateLabel }}</span>
              <NuxtLink :to="`/makewithmakey/challenges/${c.week}`" class="key drop-btn">
                Read the brief
              </NuxtLink>
            </div>
          </template>

          <template v-else>
            <div class="seal-band" aria-hidden="true">
              <span class="seal-stamp">SEALED</span>
            </div>
            <h3 class="drop-title display-3">{{ c.codename }}</h3>
            <p class="drop-release">Unlocks {{ c.releaseDateLabel }} · {{ RELEASE_TIME_IST }} IST</p>
            <p class="drop-countdown" aria-live="off">
              {{ formatCountdown(c.releaseIso) }}
            </p>
            <div class="drop-foot">
              <NuxtLink :to="`/makewithmakey/challenges/${c.week}`" class="key drop-btn">
                View schedule
              </NuxtLink>
            </div>
          </template>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.drops-head {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 6fr);
  gap: 1.5rem 3rem;
  align-items: end;
}

.drops-eyebrow {
  color: var(--on-blue-label);
}

.drops-head .display-2 {
  margin-top: 0.65rem;
}

.drops-note {
  color: var(--on-blue-label);
}

.drop-card-wide {
  margin-top: 2.5rem;
}

.wide-body {
  margin-top: 1.1rem;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 1.5rem 2.5rem;
  align-items: start;
}

.wide-body .drop-title {
  margin-top: 0;
}

.wide-sublabel {
  color: var(--field-blue);
}

.wide-list {
  margin: 0.65rem 0 0;
  padding-left: 1.15rem;
  display: grid;
  gap: 0.35rem;
  font-size: 0.95rem;
  line-height: 1.45;
  color: var(--pn-ink);
}

.wide-foot {
  margin-top: 1.25rem;
}

.drops-grid {
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.25rem;
}

@media (max-width: 1024px) {
  .drops-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 740px) {
  .wide-body,
  .drops-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.drop-card {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
  border: 2px solid var(--field-yellow);
  background: rgba(16, 8, 120, 0.35);
}

.drop-card.is-unlocked {
  background: var(--pn-enamel);
  color: var(--pn-ink);
  border-color: var(--pn-ink);
}

.drop-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid currentColor;
}

.drop-week {
  font-family: var(--font-panel);
  font-size: 1.1rem;
  text-transform: uppercase;
  color: var(--field-yellow);
}

.is-unlocked .drop-week {
  color: var(--field-blue);
}

.drop-state {
  color: var(--on-blue-label);
}

.is-unlocked .drop-state {
  color: var(--color-cyan-text);
}

.seal-band {
  margin-top: 1.1rem;
  padding: 0.45rem 0.75rem;
  border: 1.5px dashed var(--field-yellow);
  text-align: center;
}

.seal-stamp {
  font-family: var(--font-panel);
  font-size: 0.9rem;
  letter-spacing: 0.16em;
  color: var(--field-yellow);
}

.drop-title {
  margin-top: 1rem;
  color: var(--on-blue);
}

.is-unlocked .drop-title {
  color: var(--pn-ink);
}

.drop-summary {
  margin-top: 0.75rem;
  font-size: 0.98rem;
  line-height: 1.55;
  color: var(--pn-label);
}

.drop-release {
  margin-top: 0.75rem;
  font-size: 0.95rem;
  line-height: 1.45;
  color: var(--on-blue-label);
}

.drop-countdown {
  margin-top: 0.5rem;
  font-family: var(--font-panel);
  font-size: 1.35rem;
  font-variant-numeric: tabular-nums;
  color: var(--field-yellow);
}

.drop-date {
  display: block;
  margin-bottom: 0.85rem;
  font-size: 0.8125rem;
  color: var(--pn-label);
}

.drop-foot {
  margin-top: auto;
  padding-top: 1.25rem;
}

.drop-btn {
  width: 100%;
}

@media (max-width: 900px) {
  .drops-head {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
