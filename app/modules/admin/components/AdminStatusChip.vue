<script setup lang="ts">
defineProps<{ label: string, tone?: string }>()
const { view } = useMotion()
</script>

<template>
  <span class="admin-chip-stack">
    <span class="visually-hidden">{{ label }}</span>
    <Transition name="admin-chip" :css="view === 'running'">
      <span :key="label + tone" class="admin-chip" :data-tone="tone" aria-hidden="true">{{ label }}</span>
    </Transition>
  </span>
</template>

<style scoped>
.admin-chip-stack { display: inline-grid; }
.admin-chip-stack > .admin-chip { grid-area: 1 / 1; }
</style>
