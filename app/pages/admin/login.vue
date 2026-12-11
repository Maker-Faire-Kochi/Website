<script setup lang="ts">
import { computed } from 'vue'
import { ClerkLoadingCard } from '~/composables/useClerkLazy'
import AdminAuthCard from '~/modules/admin/components/AdminAuthCard.vue'
import { clerkAppearance, useAdminAuth } from '~/modules/admin/composables/useAdminAuth'

definePageMeta({
  layout: 'admin',
  adminAccess: 'guest',
  adminTitle: 'Admin sign in',
})

useSeoMeta({ title: 'Admin login — Maker Faire Kochi', robots: 'noindex, nofollow' })

const route = useRoute()
const { ready, configured, available } = useAdminAuth()

const issue = computed(() => !configured.value || route.query.reason === 'config'
  ? 'locked' : ready.value && !available.value ? 'unavailable' : undefined)

const nextPath = computed(() => {
  const n = route.query.next
  return typeof n === 'string' && n.startsWith('/admin') && !n.startsWith('/admin/login') ? n : '/admin'
})
</script>

<template>
  <AdminAuthCard
    title="Admin sign in"
    sub="Sign in to the Maker Faire Kochi organizer dashboard."
    :issue="issue"
    :signed-out="route.query.reason === 'signedout'"
  >
    <ClerkLoadingCard v-if="ready && configured && available" label="admin sign-in">
      <SignIn
        routing="hash"
        sign-up-url="/admin/sign-up"
        :force-redirect-url="nextPath"
        :appearance="clerkAppearance"
      />
    </ClerkLoadingCard>
  </AdminAuthCard>
</template>
