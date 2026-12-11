<script setup lang="ts">
import { ClerkLoadingCard } from '~/composables/useClerkLazy'
import AdminAuthCard from '~/modules/admin/components/AdminAuthCard.vue'
import { clerkAppearance, useAdminAuth } from '~/modules/admin/composables/useAdminAuth'

definePageMeta({
  layout: 'admin',
  adminAccess: 'guest',
  adminTitle: 'Create account',
})

useSeoMeta({ title: 'Create an admin account — Maker Faire Kochi', robots: 'noindex, nofollow' })

const { ready, configured, available } = useAdminAuth()
</script>

<template>
  <AdminAuthCard
    title="Create account"
    sub="Create an account, then request dashboard access from the site owner."
    :issue="!configured ? 'locked' : ready && !available ? 'unavailable' : undefined"
  >
    <!-- After sign-up, /admin's guard sends non-organizers to the lock screen. -->
    <ClerkLoadingCard v-if="ready && configured && available" label="admin account setup">
      <SignUp
        routing="hash"
        sign-in-url="/admin/login"
        force-redirect-url="/admin"
        :appearance="clerkAppearance"
      />
    </ClerkLoadingCard>
  </AdminAuthCard>
</template>
