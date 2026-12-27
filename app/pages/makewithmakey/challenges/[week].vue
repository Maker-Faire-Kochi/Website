<script setup lang="ts">
import { finalLabel, finalMinute, SEALED } from '~~/shared/mwm/schedule'
import type { MwmChallenge } from '~~/shared/mwm/types'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { scheduleRefreshAt, useScheduledRefresh } from '~/modules/mwm/composables/useChallengeFeed'

definePageMeta({ layout: 'form', key: route => route.path })

const param = encodeURIComponent(String(useRoute().params.week))
const refreshAt = ref<number | null>(null)
const closed = useState(`mwm-challenge-closed-${param}`, () => false)
const request = useLazyFetch<MwmChallenge>(`/api/mwm/challenges/${param}`, {
  credentials: 'omit', cache: 'no-cache',
  onResponse({ response }) {
    if (!response.ok) return
    closed.value = response.headers.get('X-Mwm-Submission-Phase') === 'closed'
    if (import.meta.client) refreshAt.value = scheduleRefreshAt(response.headers)
  },
})
const { data, error, status, refresh } = request
useScheduledRefresh(refreshAt, () => { void refresh({ dedupe: 'defer' }) })
const missing = computed(() => error.value?.statusCode === 404)
const loading = computed(() => !data.value && status.value !== 'error')

// Preserve the document response and SEO on direct requests. Client navigation can paint the shell first.
if (import.meta.server) {
  await request
  if (error.value) throw createError({
    statusCode: error.value.statusCode ?? 500,
    statusMessage: missing.value ? 'Challenge not found' : 'Challenge unavailable',
    fatal: true,
  })
}

const brief = computed(() => data.value && 'summary' in data.value ? data.value : null)
const sprint = useMwmSprint()
const weeks = useMwmWeeks()
const week = computed(() => weeks.value.find(({ id }) => id === data.value?.id))
// Out, but nobody has written it yet: say so instead of calling it sealed.
const late = computed(() => !!data.value?.dropsAt && !brief.value)
// It opened while this page was up: the rest of the page learns its name too.
const { load: loadSprint } = useMwmSprintLoader()
watch(() => data.value?.dropsAt, (at) => { if (import.meta.client && at && !week.value?.opens) void loadSprint() })

const sealed = computed(() => data.value?.label === SEALED)

useSiteSeo(
  () => `${sealed.value ? `Week ${data.value!.id}` : data.value?.label ?? 'Challenge brief'} · Make with Makey`,
  () => brief.value?.summary ?? (week.value
    ? `Week ${week.value.id} of Make with Makey, the free Maker Faire Kochi build sprint. The challenge is revealed here when it opens.`
    : undefined),
  () => week.value ? `/makewithmakey/challenges/${week.value.id}` : undefined,
)
useBreadcrumbs(() => [{ name: 'Make with Makey', path: '/makewithmakey' }, { name: week.value ? `Week ${week.value.id}: ${week.value.title}` : 'Challenge', path: `/makewithmakey/challenges/${week.value?.id ?? param}` }])
</script>

<template>
  <div class="mwm-sheet">
    <p class="visually-hidden" role="status">{{ loading ? 'Loading challenge brief…' : '' }}</p>
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="challenge-heading" :aria-busy="loading">
          <template v-if="data">
            <p class="label">Week {{ data.id }}<template v-if="!brief && !late"> · Locked</template></p>
            <div class="hbox"><h1 class="display">{{ data.label }}</h1></div>
            <p v-if="brief" class="copy">{{ brief.summary }}</p>
            <p v-else-if="late" class="copy">This brief is on its way. Check back soon.</p>
            <p v-else class="copy">This challenge is sealed. Its name and brief appear here the moment it opens.</p>
          </template>
          <template v-else-if="loading">
            <h1 class="visually-hidden">Challenge brief</h1>
            <LoadingSkeleton :width="7" :height="1.25" />
            <div class="hbox"><LoadingSkeleton shape="block" :width="33" class="challenge-title-skeleton" /></div>
            <LoadingSkeleton :width="24" :height="1.85" />
          </template>
          <div v-else class="hbox"><h1 class="display">Challenge brief</h1></div>
        </div>
      </div>
    </header>

    <section class="field field-paper sheet-body" aria-label="Sprint challenges">
      <div class="wrap" :aria-busy="loading">
        <div v-if="error" class="sheet-ruled">
          <p role="alert">{{ missing ? 'Challenge not found.' : 'The challenge brief is temporarily unavailable.' }}</p>
          <button v-if="!missing" type="button" class="key key-red request-key" :disabled="status === 'pending'"
            :aria-busy="status === 'pending'" @click="refresh({ dedupe: 'defer' })">Retry</button>
        </div>
        <div v-else-if="loading" class="sheet-columns" aria-hidden="true">
          <div v-for="index in 4" :key="index" class="sheet-ruled">
            <LoadingSkeleton :width="14" :height="2" />
            <LoadingSkeleton :width="25" :lines="3" />
          </div>
        </div>
        <template v-else-if="brief">
          <div class="sheet-columns">
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Must have</h2></div>
              <ul><li v-for="item in brief.mustHave" :key="item">{{ item }}</li></ul>
            </section>
            <section v-if="brief.stretch.length" class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Stretch</h2></div>
              <ul><li v-for="item in brief.stretch" :key="item">{{ item }}</li></ul>
            </section>
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Starting points</h2></div>
              <p>{{ brief.startingPoints }}</p>
            </section>
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Why it matters here</h2></div>
              <p>{{ brief.whyHere }}</p>
            </section>
          </div>
          <div class="sheet-ruled">
            <p>Final deadline <time :datetime="finalMinute(sprint).toISOString()">{{ finalLabel(sprint) }}</time></p>
            <NuxtLink to="/makewithmakey/submit" class="key key-red">{{ closed ? 'View your entries' : 'Submit a build' }}</NuxtLink>
          </div>
        </template>
        <nav class="sheet-actions" aria-label="Challenge weeks">
          <NuxtLink v-for="w in weeks" :key="w.id" :to="`/makewithmakey/challenges/${w.id}`" class="key"
            :class="{ 'is-lit': w.id === data?.id }" :aria-current="w.id === data?.id ? 'page' : undefined">
            Week {{ w.id }}
          </NuxtLink>
        </nav>
      </div>
    </section>
  </div>
</template>

<style scoped>
.challenge-heading { display: grid; gap: 0.75rem; }
.challenge-title-skeleton { block-size: calc(min(var(--pn-d1), 9cqi) * var(--lh-display)); }
</style>
