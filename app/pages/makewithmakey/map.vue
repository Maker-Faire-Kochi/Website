<script setup lang="ts">
/**
 * Retired (2026-12-12): the old district-count Maker map now lives on the Community map with only the
 * makers and builds layers on. A permanent (301) redirect on the server and in the client keeps old links
 * and search results working; the page itself renders nothing.
 */
const route = useRoute()
const target = { path: '/makewithmakey/events/map', query: { show: 'makers,builds', ...(typeof route.query.district === 'string' ? { district: route.query.district } : {}) } }
await navigateTo(target, { redirectCode: 301, replace: true })
</script>

<template>
  <div />
</template>
