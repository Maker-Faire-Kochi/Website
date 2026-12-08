<script setup lang="ts">
import AdminDashboard from '~/modules/admin/components/AdminDashboard.vue'

definePageMeta({
  layout: 'admin',
  adminAccess: 'organizer',
  adminTitle: 'Interest dashboard',
})

useSeoMeta({ title: 'Interest dashboard — Maker Faire Kochi' })
</script>

<template>
  <AdminDashboard />
</template>
