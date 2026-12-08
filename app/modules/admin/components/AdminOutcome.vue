<script setup lang="ts">
defineProps<{ message: string, error?: boolean }>()
</script>

<template>
  <span class="visually-hidden" :role="error ? 'alert' : 'status'" aria-atomic="true">{{ message }}</span>
  <p v-if="message" :key="message" class="admin-state admin-outcome" :data-tone="error ? 'attention' : undefined" aria-hidden="true">
    {{ message }}
  </p>
</template>
