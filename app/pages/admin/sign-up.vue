<script setup lang="ts">
import AdminAuthCard from '~/modules/admin/components/AdminAuthCard.vue'
import { clerkAppearance, useAdminAuth } from '~/modules/admin/composables/useAdminAuth'

definePageMeta({
  layout: 'admin',
  middleware: ['admin-guest'],
})

useSeoMeta({ title: 'Create an admin account — Maker Faire Kochi' })

const { ready, configured, available } = useAdminAuth()
</script>

<template>
  <ClientOnly>
    <AdminAuthCard
      title="Create account"
      sub="An account alone does not open the dashboard: an organizer has to approve it first."
      :message="!configured ? 'Admin is locked: Clerk keys are not configured on this deploy.'
        : ready && !available ? 'The sign-in service did not load. Check the connection and reload.' : ''"
    >
      <p v-if="!ready" class="boot">Loading…</p>
      <!-- After sign-up, /admin's guard sends non-organizers to the lock screen. -->
      <SignUp
        v-else-if="configured && available"
        routing="hash"
        sign-in-url="/admin/login"
        force-redirect-url="/admin"
        :appearance="clerkAppearance"
      />
    </AdminAuthCard>
    <template #fallback>
      <p class="boot">Loading…</p>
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
