<script setup lang="ts">
withDefaults(defineProps<{ columns: number, rows?: number }>(), { rows: 8 })
</script>

<template>
  <tbody class="admin-table-placeholder" aria-hidden="true">
    <tr v-for="row in rows" :key="row">
      <td v-for="column in columns" :key="column">
        <LoadingSkeleton :width="column === 1 ? 7 : 4" />
      </td>
    </tr>
  </tbody>
</template>
