<script setup lang="ts">
/**
 * /makewithmakey in the 8-bit dimension. Four layouts of the same content (px/content.ts) wait for a choice:
 *   ?look=walk     one long walk: a side-scroller, dawn to night
 *   ?look=map      the island map: a compass, a road and eight islands
 *   ?look=console  the console: every section is another game
 *   ?look=os       Makey OS: windows on a yellow desktop
 * ?intro=1 replays the opening, ?intro=0 leaves it out. When one is chosen: make it the default, delete the rest.
 */
import jersey from '~/assets/fonts/mwm8/jersey-10.woff2?url'
import '../px/px.css'
import { useLandingContent } from '../px/content'
import PxIntro from '../px/PxIntro.vue'
import { SHIFT_BOOT, useShiftPlays } from '../px/useShift'
import { LOOKS, type Look } from './looks'

const props = defineProps<{ look: Look }>()
useHead({
  script: [{ innerHTML: SHIFT_BOOT, tagPriority: 'critical' }],
  link: [{ rel: 'preload', as: 'font', type: 'font/woff2', href: jersey, crossorigin: '' }],
})
const plays = useShiftPlays()
const { init, mounted } = useMotion()
onMounted(() => { init(); mounted.value = true })
const layout = LOOKS[props.look]
// scripts/check-mwm-8bit.mjs compares the page with every word it should say
const content = useLandingContent()
if (import.meta.dev) onMounted(() => { (window as unknown as Record<string, unknown>).__content = JSON.parse(JSON.stringify(content.value)) })
</script>

<template>
  <div class="px8" :class="'look-' + look">
    <a class="px-btn px-skip" href="#rewards">Skip to the content</a>
    <component :is="layout" />
    <PxIntro :key="plays" />
  </div>
</template>
