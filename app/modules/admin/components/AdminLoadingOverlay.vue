<script setup lang="ts">
defineProps<{ loading: boolean }>()
</script>

<template>
  <Transition name="admin-load">
    <div v-if="loading" class="admin-loading-overlay" aria-hidden="true">
      <slot><LoadingSkeleton shape="block" /></slot>
    </div>
  </Transition>
</template>

<style scoped>
.admin-loading-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  background: var(--admin-loading-ground, var(--pn-enamel));
  pointer-events: none;
}
</style>
