<script setup lang="ts">
/**
 * /makewithmakey in the 8-bit dimension: one long walk, a side-scroller from dawn to night (walk/), with its words in
 * px/content.ts. ?intro=1 replays the opening, ?intro=0 leaves it out.
 */
import jersey from '~/assets/fonts/mwm8/jersey-10.woff2?url'
import '../px/px.css'
import { useLandingContent } from '../px/content'
import PxIntro from '../px/PxIntro.vue'
import { SHIFT_BOOT, useShiftPlays } from '../px/useShift'
import WalkLook from './walk/WalkLook.vue'

useHead({
  script: [{ innerHTML: SHIFT_BOOT, tagPriority: 'critical' }],
  link: [{ rel: 'preload', as: 'font', type: 'font/woff2', href: jersey, crossorigin: '' }],
})
const plays = useShiftPlays()
const { init, mounted } = useMotion()
onMounted(() => { init(); mounted.value = true })
// scripts/check-mwm-8bit.mjs compares the page with every word it should say
const content = useLandingContent()
if (import.meta.dev) onMounted(() => { (window as unknown as Record<string, unknown>).__content = JSON.parse(JSON.stringify(content.value)) })
</script>

<template>
  <div class="px8 look-walk">
    <a class="px-btn px-skip" href="#rewards">Skip to the content</a>
    <WalkLook />
    <PxIntro :key="plays" />
  </div>
</template>
