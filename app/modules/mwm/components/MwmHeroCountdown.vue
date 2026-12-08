<script setup lang="ts">
/**
 * The hero's ticking figures, on their own so the 1 s clock re-renders only this
 * line and not the whole hero (its scene slot, keys and copy).
 */
import { countdownUnits } from '../composables/phase'
import { useSprintClock } from '../composables/useSprintClock'

const props = defineProps<{ target: Date, label: string }>()
const { tick } = useSprintClock()
const units = computed(() => (tick.value ? countdownUnits(props.target, tick.value) : null))
</script>

<template>
  <p v-if="units" class="phase-count">
    <span v-for="u in units" :key="u.key" class="count-unit" aria-hidden="true"><b>{{ u.value }}</b>{{ u.label }}</span>
    <span class="count-label" aria-hidden="true">{{ label }}</span>
    <span class="visually-hidden">{{ units[0]!.value }} days {{ units[1]!.value }} hours {{ units[2]!.value }} minutes {{ label }}</span>
  </p>
</template>
