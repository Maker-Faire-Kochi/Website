<script setup lang="ts">
import type { ChallengeBriefPublic } from '~~/shared/sprint/types'
import { RELEASE_TIME_IST, SPRINT_DEADLINE_LABEL } from '~~/shared/sprint/constants'

definePageMeta({ layout: 'sprint-sheet' })

const route = useRoute()
const weekParam = Number(route.params.week)

if (!Number.isInteger(weekParam) || weekParam < 0 || weekParam > 4) {
  throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
}

const { data: brief } = await useFetch<ChallengeBriefPublic>(`/api/sprint/challenges/${weekParam}`)

if (!brief.value) {
  throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
}

useHead(() => ({
  title: brief.value?.unlocked
    ? `${brief.value.label}: ${brief.value.title} — Make with Makey`
    : `${brief.value?.label} (Sealed) — Make with Makey`,
  meta: brief.value?.unlocked
    ? []
    : [{ name: 'robots', content: 'noindex, nofollow' }],
}))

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

const countdownLabel = computed(() => {
  if (!brief.value) return ''
  const diff = new Date(brief.value.releaseIso).getTime() - nowMs.value
  if (diff <= 0) return 'Unlocking now — refresh to read the brief.'
  const d = Math.floor(diff / 86400000)
  const h = Math.floor((diff % 86400000) / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`
})
</script>

<template>
  <div v-if="brief" class="challenge-page">
    <section class="field field-yellow ch-hero">
      <div class="wrap ch-hero-in">
        <div>
          <p class="label ch-kicker">{{ brief.label }} · Make with Makey</p>
          <h1 class="display ch-title">
            {{ brief.unlocked ? brief.title : `${brief.label} · Sealed` }}
          </h1>
          <p class="lede ch-lede">
            <template v-if="brief.unlocked">{{ brief.summary }}</template>
            <template v-else>
              This challenge brief is sealed until {{ brief.releaseDateLabel }} at {{ RELEASE_TIME_IST }} IST.
            </template>
          </p>
        </div>

        <div class="ch-actions">
          <NuxtLink to="/makewithmakey/register" class="key key-red">Register</NuxtLink>
          <NuxtLink :to="`/makewithmakey/submit?week=${brief.week}`" class="key">Submit build</NuxtLink>
        </div>
      </div>
    </section>

    <section v-if="!brief.unlocked" class="field field-blue ch-sealed" aria-labelledby="sealed-title">
      <div class="wrap sealed-card">
        <div class="sealed-badge" aria-hidden="true">SEALED</div>
        <h2 id="sealed-title" class="display-2">{{ brief.codename }}</h2>
        <p class="sealed-date">
          Unlocks on <time :datetime="brief.releaseIso">{{ brief.releaseDateLabel }}</time> at {{ RELEASE_TIME_IST }} IST
        </p>
        <p class="sealed-timer" aria-live="off">{{ countdownLabel }}</p>
        <p class="copy sealed-note">
          Problem statements are held server-side until drop time. All weeks remain open for submission until {{ SPRINT_DEADLINE_LABEL }}.
        </p>
        <div class="sealed-links">
          <NuxtLink to="/makewithmakey" class="key">Back to sprint</NuxtLink>
        </div>
      </div>
    </section>

    <template v-else>
      <section class="field field-paper ch-body">
        <div class="wrap ch-grid">
          <div class="ch-block">
            <p class="label ch-label">01 · The Problem</p>
            <p class="copy ch-problem">{{ brief.problem }}</p>
          </div>

          <div class="ch-block">
            <p class="label ch-label">02 · Must-have requirements</p>
            <ul class="ch-list">
              <li v-for="item in brief.mustHaves" :key="item">{{ item }}</li>
            </ul>
          </div>

          <div v-if="brief.stretchGoals?.length" class="ch-block">
            <p class="label ch-label">03 · Stretch goals</p>
            <ul class="ch-list">
              <li v-for="item in brief.stretchGoals" :key="item">{{ item }}</li>
            </ul>
          </div>

          <div v-if="brief.startingPoints?.length" class="ch-block">
            <p class="label ch-label">04 · Starting points</p>
            <ul class="ch-list">
              <li v-for="item in brief.startingPoints" :key="item">{{ item }}</li>
            </ul>
          </div>

          <div v-if="brief.whereItCanGo?.length" class="ch-block">
            <p class="label ch-label">05 · Where it can go</p>
            <ul class="ch-list">
              <li v-for="item in brief.whereItCanGo" :key="item">{{ item }}</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="field field-blue chapter-field" aria-label="Workshop scene">
        <ThreeSceneChapter
          :scene="brief.week % 2 === 0 ? 'electronics' : 'workshop'"
          poster="/img/scenes/electronics"
          focus="0.44 1 0 1"
          phone-focus="0 1 0 1"
          side="left"
          style="--chapter-ground: var(--field-blue)"
          caption="Build in the open, document your steps, and submit before 20 January 2027."
        >
          <div class="chapter-panel field-yellow">
            <h2 class="display-2">Ready to build?</h2>
            <p class="copy ch-panel-copy">
              Submit your GitHub repository and working demo video before {{ SPRINT_DEADLINE_LABEL }}.
            </p>
            <div class="ch-panel-actions">
              <NuxtLink :to="`/makewithmakey/submit?week=${brief.week}`" class="key key-red">Submit for {{ brief.label }}</NuxtLink>
              <NuxtLink to="/makewithmakey/register" class="key">Register</NuxtLink>
            </div>
          </div>
        </ThreeSceneChapter>
      </section>
    </template>
  </div>
</template>

<style scoped>
.ch-hero {
  padding: clamp(3rem, 7vw, 6rem) 0;
}

.ch-hero-in {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
  gap: 2rem;
  align-items: end;
}

.ch-kicker {
  color: var(--pn-ink);
}

.ch-title {
  margin-top: 0.65rem;
}

.ch-lede {
  margin-top: 1rem;
  color: var(--field-blue);
  max-width: 48ch;
}

.ch-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: flex-end;
}

.ch-sealed {
  padding: clamp(3.5rem, 8vw, 7rem) 0;
}

.sealed-card {
  max-width: 46rem;
  padding: 2.5rem;
  border: 2px solid var(--field-yellow);
  background: rgba(16, 8, 120, 0.35);
}

.sealed-badge {
  display: inline-block;
  padding: 0.35rem 0.9rem;
  border: 1.5px dashed var(--field-yellow);
  font-family: var(--font-panel);
  font-size: 0.9rem;
  letter-spacing: 0.14em;
  color: var(--field-yellow);
}

.sealed-card .display-2 {
  margin-top: 1.25rem;
}

.sealed-date {
  margin-top: 0.9rem;
  font-size: 1.1rem;
  color: var(--on-blue);
}

.sealed-timer {
  margin-top: 0.75rem;
  font-family: var(--font-panel);
  font-size: clamp(1.75rem, 3.5vw, 2.75rem);
  font-variant-numeric: tabular-nums;
  color: var(--field-yellow);
}

.sealed-note {
  margin-top: 1.25rem;
  color: var(--on-blue-label);
}

.sealed-links {
  margin-top: 1.75rem;
}

.ch-grid {
  display: grid;
  gap: 2.5rem;
  max-width: 56rem;
}

.ch-block {
  padding-top: 1.5rem;
  border-top: 2px solid var(--pn-ink);
}

.ch-block:first-child {
  padding-top: 0;
  border-top: 0;
}

.ch-label {
  color: var(--field-blue);
}

.ch-problem {
  margin-top: 0.9rem;
}

.ch-list {
  margin: 0.9rem 0 0;
  padding-left: 1.25rem;
  display: grid;
  gap: 0.65rem;
  font-size: 1.05rem;
  line-height: 1.55;
}

.ch-panel-copy {
  margin-top: 1rem;
}

.ch-panel-actions {
  margin-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

@media (max-width: 900px) {
  .ch-hero-in {
    grid-template-columns: minmax(0, 1fr);
  }

  .ch-actions {
    justify-content: flex-start;
  }
}
</style>
