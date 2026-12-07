<script setup lang="ts">
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import MwmDocument from '~/modules/mwm/components/MwmDocument.vue'
import MwmGuideJudging from '~/modules/mwm/components/MwmGuideJudging.vue'
import MwmRules from '~/modules/mwm/components/MwmRules.vue'
import MwmGuidelines from '~/modules/mwm/components/MwmGuidelines.vue'
import MwmGuideWeek from '~/modules/mwm/components/MwmGuideWeek.vue'

definePageMeta({ layout: 'form' })
const description = 'The Make with Makey sprint guide covers build documentation, judging and awards, the rules and guidelines, and what to expect each week.'
useSeoMeta({ title: 'Guide · Make with Makey · Maker Faire Kochi', description, ogTitle: 'Guide · Make with Makey', ogDescription: description })
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Sprint guide</h1></div>
        <nav class="sheet-actions guide-index" aria-label="Guide sections">
          <NuxtLink to="/makewithmakey">Overview</NuxtLink>
          <a href="#document">Document your build</a>
          <a href="#judging">Judging and awards</a>
          <a href="#rules">Rules</a>
          <a href="#guidelines">Guidelines</a>
          <a href="#week">A week of the sprint</a>
          <a href="#hacktoberfest">Hacktoberfest comparison</a>
        </nav>
      </div>
    </header>
    <MwmDocument />
    <MwmGuideJudging />
    <MwmRules />
    <MwmGuidelines />
    <MwmGuideWeek />
  </div>
</template>

<style scoped>
.guide-index { column-gap: 1.25rem; row-gap: 0; }
.guide-index a { display: inline-flex; align-items: center; min-height: max(44px, 2.75rem); color: inherit; }
</style>
