<script setup lang="ts">
import { computed } from 'vue'
import AdminAuthCard from '~/modules/admin/components/AdminAuthCard.vue'
import { clerkAppearance, useAdminAuth } from '~/modules/admin/composables/useAdminAuth'

definePageMeta({
  layout: 'admin',
  middleware: ['admin-guest'],
})

useSeoMeta({ title: 'Admin login — Maker Faire Kochi' })

const route = useRoute()
const { ready, configured, available } = useAdminAuth()

const lockReason = computed(() => {
  if (!configured.value || route.query.reason === 'config') {
    return 'Admin is locked: Clerk keys are not configured on this deploy.'
  }
  if (ready.value && !available.value) {
    return 'The sign-in service did not load. Check the connection and reload.'
  }
  if (route.query.reason === 'signedout') return 'You were signed out. Sign in again.'
  return ''
})

const nextPath = computed(() => {
  const n = route.query.next
  return typeof n === 'string' && n.startsWith('/admin') && !n.startsWith('/admin/login') ? n : '/admin'
})
</script>

<template>
  <ClientOnly>
    <AdminAuthCard
      title="Admin sign in"
      sub="For Maker Faire Kochi organizers. Anyone can create an account; an organizer approves who gets in."
      :message="lockReason"
    >
      <p v-if="!ready" class="boot">Loading lock screen…</p>
      <SignIn
        v-else-if="configured && available"
        routing="hash"
        sign-up-url="/admin/sign-up"
        :force-redirect-url="nextPath"
        :appearance="clerkAppearance"
      />
    </AdminAuthCard>
    <template #fallback>
      <p class="boot">Loading lock screen…</p>
    </template>
  </ClientOnly>
</template>

<style scoped>
.boot {
  margin: 3rem auto;
  text-align: center;
  color: var(--pn-label);
  font-family: var(--font-readout);
  font-size: 0.8rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
</style>
