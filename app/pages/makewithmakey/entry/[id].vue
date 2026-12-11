<script setup lang="ts">
import type { publicEntry } from '~~/shared/mwm/publish'
import { WEEKS } from '~~/shared/mwm/schedule'
import { isHttpsUrl } from '~~/shared/mwm/validate'
import { clampDescription } from '~~/shared/seo/jsonld'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'

definePageMeta({ layout: 'form', key: route => route.path })

const id = encodeURIComponent(String(useRoute().params.id))
const cacheControl = import.meta.server ? useResponseHeader('Cache-Control') : undefined
if (cacheControl) cacheControl.value = 'private, no-store'
const request = useLazyFetch<NonNullable<ReturnType<typeof publicEntry>>>(`/api/mwm/entry/${id}`, {
  credentials: 'omit',
  onResponse({ response }) {
    if (cacheControl && response.ok) cacheControl.value = response.headers.get('Cache-Control') ?? 'private, no-store'
  },
})
const { data: entry, error, status, refresh } = request
const missing = computed(() => error.value?.statusCode === 404)
const loading = computed(() => !entry.value && status.value !== 'error')

if (import.meta.server) {
  await request
  if (!entry.value) throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: !error.value || missing.value ? 'Build not found' : 'Build unavailable',
    fatal: true,
  })
}

const week = computed(() => WEEKS.find(week => week.id === entry.value?.week))
const links = computed(() => [
  { label: 'Project repository', url: entry.value?.repo_url },
  { label: 'Demo', url: entry.value?.demo_url },
  { label: 'Video', url: entry.value?.video_url },
].filter(({ url }) => url && isHttpsUrl(url)))

const title = computed(() => `${entry.value?.project_title ?? 'Build details'} · Make with Makey`)
const description = computed(() => clampDescription(entry.value?.summary))
useSiteSeo(title, description)
useBreadcrumbs(() => [{ name: 'Make with Makey', path: '/makewithmakey' }, { name: entry.value?.project_title ?? 'Build', path: `/makewithmakey/entry/${id}` }])
</script>

<template>
  <div class="mwm-sheet">
    <p class="visually-hidden" role="status">{{ loading ? 'Loading build details…' : '' }}</p>
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="entry-heading" :aria-busy="loading">
          <template v-if="entry">
            <NuxtLink v-if="week" :to="`/makewithmakey/challenges/${week.id}`">Week {{ week.id }} · {{ week.title }}</NuxtLink>
            <div class="hbox"><h1 class="display">{{ entry.project_title }}</h1></div>
            <p class="lede team">{{ entry.team_name }}</p>
          </template>
          <template v-else-if="loading">
            <h1 class="visually-hidden">Build details</h1>
            <LoadingSkeleton :width="12" :height="1.5" />
            <div class="hbox"><LoadingSkeleton shape="block" :width="35" class="entry-title-skeleton" /></div>
            <LoadingSkeleton :width="16" class="entry-team-skeleton" />
          </template>
          <div v-else class="hbox"><h1 class="display">Build details</h1></div>
        </div>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Build details">
      <div class="wrap" :aria-busy="loading">
        <div v-if="error" class="sheet-ruled">
          <p role="alert">{{ missing ? 'Build not found.' : 'Build details are temporarily unavailable.' }}</p>
          <button v-if="!missing" type="button" class="key key-red request-key" :disabled="status === 'pending'"
            :aria-busy="status === 'pending'" @click="refresh({ dedupe: 'defer' })">Retry</button>
        </div>
        <template v-else-if="entry">
          <p class="copy summary">{{ entry.summary }}</p>
          <div v-if="links.length" class="sheet-actions">
            <a v-for="(link, index) in links" :key="link.label" :href="link.url!" class="key"
              :class="{ 'key-red': index === 0 }" target="_blank" rel="noopener noreferrer">{{ link.label }}</a>
          </div>
        </template>
        <template v-else>
          <LoadingSkeleton :width="38" :lines="4" />
          <LoadingSkeleton shape="block" :width="12" :height="3" />
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.entry-heading { display: grid; gap: 0.75rem; }
.entry-title-skeleton { block-size: calc(min(var(--pn-d1), 9cqi) * var(--lh-display)); }
.entry-team-skeleton { block-size: calc(clamp(1.25rem, 2vw, 1.6rem) * 1.35); }
.team, .summary { overflow-wrap: anywhere; }
.summary { white-space: pre-line; }
</style>
