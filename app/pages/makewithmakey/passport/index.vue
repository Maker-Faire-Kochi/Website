<script setup lang="ts">
import type { SprintPassportPublic, SprintSessionUser } from '~~/shared/sprint/types'

definePageMeta({ layout: 'sprint-sheet' })

useSeoMeta({
  title: 'Maker Passport — Make with Makey · Maker Faire Kochi',
  description: 'View your Make with Makey Maker Passport, stamps, and physical reward milestones.',
})

const showShareCard = ref(false)
const { authHeaders, signInWithGoogle } = useSprintAuth()

const sessionData = ref<{
  configured: { auth: boolean, db: boolean }
  user: SprintSessionUser | null
}>({ configured: { auth: false, db: false }, user: null })

const passport = ref<SprintPassportPublic | null>(null)

onMounted(async () => {
  const headers = await authHeaders()
  sessionData.value = await $fetch('/api/sprint/session', { headers })
  if (sessionData.value?.user) {
    const res = await $fetch<{ passport: SprintPassportPublic | null }>('/api/sprint/passport', { headers })
    passport.value = res.passport
  }
})
</script>

<template>
  <div class="passport-page">
    <section class="field field-yellow passport-hero">
      <div class="wrap">
        <p class="label">Make with Makey · Digital Passport</p>
        <h1 class="display">Maker Passport</h1>
      </div>
    </section>

    <section class="field field-paper passport-body">
      <div class="wrap">
        <div v-if="!sessionData?.user" class="gate-card">
          <h2 class="display-2">Sign in to open your passport</h2>
          <p class="copy">Sign in with Google to view your stamps and reward milestones.</p>
          <div class="gate-actions">
            <button type="button" class="key key-red" :disabled="!sessionData?.configured?.auth" @click="signInWithGoogle('/makewithmakey/passport')">
              Continue with Google
            </button>
            <NuxtLink to="/makewithmakey/register" class="key">Register</NuxtLink>
          </div>
        </div>

        <div v-else-if="!passport" class="gate-card">
          <h2 class="display-2">No passport yet</h2>
          <p class="copy">Complete your sprint registration to receive your Maker Passport number.</p>
          <NuxtLink to="/makewithmakey/register" class="key key-red">Complete registration</NuxtLink>
        </div>

        <template v-else>
          <SprintMakerPassportBook :passport="passport" :is-owner="true" />

          <div class="share-toggle">
            <button type="button" class="key" @click="showShareCard = !showShareCard">
              {{ showShareCard ? 'Hide share card' : 'Generate 1080×1080 share card' }}
            </button>
            <NuxtLink :to="`/makewithmakey/passport/${passport.handle}`" class="key">
              Public passport link
            </NuxtLink>
          </div>

          <LazySprintPassportShareCard v-if="showShareCard" :passport="passport" />
        </template>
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

.gate-card {
  max-width: 42rem;
  padding: 2rem;
  border: 2px solid var(--pn-ink);
  background: var(--color-white);
  display: grid;
  gap: 1rem;
  justify-items: start;
}

.gate-actions,
.share-toggle {
  margin-top: 1.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
