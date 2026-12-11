<script setup lang="ts">
import AdminEvents from '~/modules/admin/components/AdminEvents.vue'

definePageMeta({
  layout: 'admin',
  adminAccess: 'organizer',
  adminTitle: 'Event requests',
})

useSeoMeta({ title: 'Event requests — admin', robots: 'noindex, nofollow' })
</script>

<template>
  <AdminEvents />
</template>
