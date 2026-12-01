<script setup lang="ts">
import type { SprintPassportPublic } from '~~/shared/sprint/types'

definePageMeta({ layout: 'sprint-sheet' })

const route = useRoute()
const handle = String(route.params.handle || '')

const { data, error } = await useFetch<{ passport: SprintPassportPublic }>(`/api/sprint/passport/${encodeURIComponent(handle)}`)

if (error.value || !data.value?.passport) {
  throw createError({ statusCode: 404, statusMessage: 'Passport not found' })
}

const passport = computed(() => data.value!.passport)

useSeoMeta({
  title: `${passport.value.name} (@${passport.value.handle}) — Maker Passport · Make with Makey`,
  description: `Maker Passport ${passport.value.passportNumber} · ${passport.value.stamps.length} stamps earned.`,
})
</script>

<template>
  <div class="passport-page">
    <section class="field field-yellow passport-hero">
      <div class="wrap">
        <p class="label">Public Maker Passport · {{ passport.passportNumber }}</p>
        <h1 class="display">{{ passport.name }}</h1>
      </div>
    </section>

    <section class="field field-paper passport-body">
      <div class="wrap">
        <SprintMakerPassportBook :passport="passport" :is-owner="false" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.passport-hero {
  padding: clamp(3rem, 7vw, 5.5rem) 0;
}

.passport-body {
  padding: 2.5rem 0 5rem;
}
</style>
