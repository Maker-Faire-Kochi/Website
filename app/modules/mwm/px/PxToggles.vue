<script setup lang="ts">
/** Sound (off until pressed) and Pause (WCAG 2.2.2: stops every world on the page). Each layout styles the two buttons itself. */
import { usePxSound } from './sound'

defineProps<{ buttonClass?: string }>()
const { on, toggle } = usePxSound()
const { view, toggle: pause } = useMotion()
</script>

<template>
  <button type="button" :class="buttonClass" class="px-toggle" :aria-pressed="on" @click="toggle">Sound<span aria-hidden="true">&nbsp;{{ on ? 'on' : 'off' }}</span></button>
  <button v-if="view !== 'reduced'" type="button" :class="buttonClass" class="px-toggle" :aria-pressed="view === 'paused'" @click="pause">{{ view === 'paused' ? 'Play' : 'Pause' }}<span class="px-sr"> the animation</span></button>
</template>
