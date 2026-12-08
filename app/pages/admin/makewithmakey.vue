<script setup lang="ts">
import AdminMwm from '~/modules/admin/components/AdminMwm.vue'

definePageMeta({
  layout: 'admin',
  adminAccess: 'organizer',
  adminTitle: 'Make with Makey',
})

useSeoMeta({ title: 'Make with Makey — admin' })
</script>

<template>
  <AdminMwm />
</template>
