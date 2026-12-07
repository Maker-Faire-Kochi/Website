<script setup lang="ts">
import type { publicEntry } from '~~/shared/mwm/publish'
import { WEEKS } from '~~/shared/mwm/schedule'
import { isHttpsUrl } from '~~/shared/mwm/validate'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'

definePageMeta({ layout: 'form', key: route => route.path })

const id = encodeURIComponent(String(useRoute().params.id))
const cacheControl = import.meta.server ? useResponseHeader('Cache-Control') : undefined
if (cacheControl) cacheControl.value = 'private, no-store'
const { data: entry, error } = await useFetch<NonNullable<ReturnType<typeof publicEntry>>>(`/api/mwm/entry/${id}`, {
  credentials: 'omit',
  onResponse({ response }) {
    if (cacheControl && response.ok) cacheControl.value = response.headers.get('Cache-Control') ?? 'private, no-store'
  },
})
if (!entry.value) throw createError({
  statusCode: error.value?.statusCode ?? 404,
  statusMessage: !error.value || error.value.statusCode === 404 ? 'Build not found' : 'Build unavailable',
  fatal: true,
})

const week = computed(() => WEEKS.find(week => week.id === entry.value?.week))
const links = computed(() => [
  { label: 'Project repository', url: entry.value?.repo_url },
  { label: 'Demo', url: entry.value?.demo_url },
  { label: 'Video', url: entry.value?.video_url },
].filter(({ url }) => url && isHttpsUrl(url)))

const title = computed(() => entry.value ? `${entry.value.project_title} · Make with Makey` : undefined)
const description = computed(() => entry.value?.summary)
useSeoMeta({ title, description, ogTitle: title, ogDescription: description })
</script>

<template>
  <div v-if="entry" class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <NuxtLink v-if="week" :to="`/makewithmakey/challenges/${week.id}`">Week {{ week.id }} · {{ week.title }}</NuxtLink>
        <div class="hbox"><h1 class="display">{{ entry.project_title }}</h1></div>
        <p class="lede team">{{ entry.team_name }}</p>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Build details">
      <div class="wrap">
        <p class="copy summary">{{ entry.summary }}</p>
        <div v-if="links.length" class="sheet-actions">
          <a v-for="(link, index) in links" :key="link.label" :href="link.url!" class="key"
            :class="{ 'key-red': index === 0 }" target="_blank" rel="noopener noreferrer">{{ link.label }}</a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.team, .summary { overflow-wrap: anywhere; }
.summary { white-space: pre-line; }
</style>
