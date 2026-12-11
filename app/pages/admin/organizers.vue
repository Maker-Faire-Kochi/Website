<script setup lang="ts">
import AdminOrganizers from '~/modules/admin/components/AdminOrganizers.vue'

definePageMeta({
  layout: 'admin',
  adminAccess: 'organizer',
  adminTitle: 'Organizers',
})

useSeoMeta({ title: 'Organizers — admin', robots: 'noindex, nofollow' })
</script>

<template>
  <AdminOrganizers />
</template>
