<script setup lang="ts">
import type { SprintEntryPublic } from '~~/shared/sprint/types'

definePageMeta({ layout: 'sprint-sheet' })

const route = useRoute()
const id = String(route.params.id || '')

const { data, error } = await useFetch<{ entry: SprintEntryPublic }>(`/api/sprint/entry/${encodeURIComponent(id)}`)

if (error.value || !data.value?.entry) {
  throw createError({ statusCode: 404, statusMessage: 'Entry not found' })
}

const entry = computed(() => data.value!.entry)

useSeoMeta({
  title: `${entry.value.projectTitle} — Week ${entry.value.week} · Make with Makey`,
  description: entry.value.summary,
})
</script>

<template>
  <div class="entry-page">
    <section class="field field-yellow entry-hero">
      <div class="wrap">
        <p class="label">Week {{ entry.week }} · Accepted Build</p>
        <h1 class="display entry-title">{{ entry.projectTitle }}</h1>
        <p class="lede entry-lede">{{ entry.summary }}</p>
      </div>
    </section>

    <section class="field field-paper entry-body">
      <div class="wrap entry-grid">
        <dl class="entry-facts">
          <div>
            <dt class="label">Team</dt>
            <dd>
              <span v-if="entry.teamName">{{ entry.teamName }} · </span>
              <span v-for="(m, idx) in entry.members" :key="m.githubUsername">
                <template v-if="idx > 0">, </template>
                <NuxtLink v-if="m.handle" :to="`/makewithmakey/passport/${m.handle}`" class="member-link">
                  {{ m.name }} (@{{ m.githubUsername }})
                </NuxtLink>
                <template v-else>{{ m.name }} (@{{ m.githubUsername }})</template>
              </span>
            </dd>
          </div>
          <div>
            <dt class="label">Location</dt>
            <dd>{{ entry.city }}, {{ entry.district }}</dd>
          </div>
          <div>
            <dt class="label">Total BOM cost</dt>
            <dd>INR {{ entry.bomCostInr }}</dd>
          </div>
          <div>
            <dt class="label">Accepted</dt>
            <dd>{{ new Date(entry.acceptedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }) }}</dd>
          </div>
        </dl>

        <div class="entry-links">
          <a :href="entry.repoUrl" target="_blank" rel="noopener noreferrer" class="key key-red">
            GitHub Repository
          </a>
          <a :href="entry.videoUrl" target="_blank" rel="noopener noreferrer" class="key">
            Working Demo Video
          </a>
          <a v-if="entry.liveDemoUrl" :href="entry.liveDemoUrl" target="_blank" rel="noopener noreferrer" class="key">
            Live Demo
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.entry-hero {
  padding: clamp(3rem, 7vw, 5.5rem) 0;
}

.entry-title {
  margin-top: 0.65rem;
}

.entry-lede {
  margin-top: 1rem;
  color: var(--field-blue);
  max-width: 56ch;
}

.entry-body {
  padding: 2.5rem 0 5rem;
}

.entry-grid {
  display: grid;
  gap: 2rem;
  max-width: 56rem;
}

.entry-facts {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 1.5rem;
  padding: 1.5rem 0;
  border-top: 2px solid var(--pn-ink);
  border-bottom: 2px solid var(--pn-ink);
}

.entry-facts dd {
  margin: 0.35rem 0 0;
  font-size: 1.05rem;
  font-weight: 600;
}

.member-link {
  color: var(--field-blue);
  text-decoration: underline;
}

.entry-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}
</style>
