<script setup lang="ts">
import AdminChallenges from '~/modules/admin/components/AdminChallenges.vue'

definePageMeta({
  layout: 'admin',
  adminAccess: 'organizer',
  adminTitle: 'Challenges',
})

useSeoMeta({ title: 'Challenges — admin', robots: 'noindex, nofollow' })
</script>

<template>
  <AdminChallenges />
</template>
